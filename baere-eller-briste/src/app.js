// Bære eller briste: løkka, kameraet, pekeren og alt som binder delene sammen.
// Tegningen, lyden, oppdragene, lagringen og Claude hentes hver for seg. Mangler en av dem, går resten videre uten.
import { World } from './world.js';
import * as G from './geom.js';
import { principal } from './fem.js';
import { MATERIALER, utnyttelse } from './materials.js';
import { Bygg, tauplass } from './bygg.js';
import { Verktoy, GRUPPER, gruppeFor, harBredde, RUNDT, mallinje } from './tools.js';
import { aapning, AAPNINGSRAMME, tomBenk, storrelseFor, STORRELSER, FORSOK } from './benk.js';
import { Reserve, mini, TomLyd, tomtLager, tomHjelper } from './reserve.js';
import { Ui } from './ui.js';
import { lengde, vekt, mpa, prosent, med } from './tall.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), $ = i => document.getElementById(i), STEG = 1 / 60, hent = p => import(p).catch(e => { console.warn('Mangler', p, e?.message || e); return null; });
const mono = px => `500 ${px}px "Martian Mono", ui-monospace, Menlo, monospace`;
// Fargene på det som tegnes over lysbordet, følger hvor lyst bordet er, ikke temaet
const PAA = {
  mork: { na: '#ffb21a', brudd: '#ff5b3d', bruddsvak: 'rgba(255,91,61,.16)', tekst: '#f3ecdf', dempet: 'rgba(243,236,223,.62)', svak: 'rgba(255,232,196,.30)', bak: 'rgba(15,13,10,.86)', messing: '#e2ae55', messingsvak: 'rgba(226,174,85,.18)', strekk: '#ff8a3c', trykk: '#7cc4ff', mono },
  lys: { na: '#a35d00', brudd: '#c62f12', bruddsvak: 'rgba(198,47,18,.12)', tekst: '#1b1813', dempet: 'rgba(40,33,22,.66)', svak: 'rgba(50,38,18,.34)', bak: 'rgba(255,254,250,.88)', messing: '#8a5c0c', messingsvak: 'rgba(170,120,30,.18)', strekk: '#c8380c', trykk: '#0c4da2', mono },
};
const SPOR = 900; // så mange bilder huskes til tilbakespolingen

class App {
  constructor() {
    Object.assign(this, {
      S: new Bygg(aapning()), side: 'aapning', modus: 'gar', oppdrag: null, ramme: AAPNINGSRAMME, view: { cx: 0, cy: .28, k: 1000, w: innerWidth, h: innerHeight, dpr: 1 }, maalv: null, ro: matchMedia('(prefers-reduced-motion: reduce)').matches,
      o: { tema: 'mork', filter: 0, natrium: false, visning: 'lys', styrke: 1, kraftlinjer: false, tid: 0, ro: false }, vinkel: 0, krefter: false, forstorr: 1, sakte: false, sist: {}, verktoy: 'hand', mat: 'akryl', kg: 10, bilfart: 1, pressekraft: 0, egen: false,
      br: { strek: .025, frihand: .03, visk: .03, hull: .035 }, folere: [], foler: null, snitt: null, valgt: null, anslag: 0, lapper: [], smuler: [], spor: [], film: null, minne: new Map(), innst: { lyd: true, volum: .8, tema: 'auto', magnet: true }, framgang: {}, oppdragene: [], dagens: null, utgave: 0, akk: 0, rord: 0,
      lyd: new TomLyd(), L: tomtLager(), C: tomHjelper(), M: null, X: null, linjer: null, r: null,
    }); for (const g of GRUPPER) this.sist[g.id] = g.v[0]; this.dprMaks = Math.min(2, devicePixelRatio || 1);
  }
  get w() { return this.S.w; } get magnet() { return this.innst.magnet; }

  async start() {
    this.c = $('bord'); this.over = $('over'); this.x = this.over.getContext('2d'); this.v = new Verktoy(this); this.S.slipp(); for (let i = 0; i < 40; i++) this.S.w.step(STEG); this.S.w.drain(); this.tema(true); this.ui = new Ui(this); this.maal(); this.tilpass(true); this._pekere(); this._taster();
    const [R, li] = await Promise.all([hent('./render.js'), hent('./lines.js')]); this.linjer = li; try { this.r = new R.Render(this.c); this.r.draw(this.S.w, this.view, this._o()); } catch (e) { console.warn(e?.message || e); const n = this.c.cloneNode(); this.c.replaceWith(n); this.c = n; this.r = new Reserve(n); this.uten = String(e?.message || ''); }
    new ResizeObserver(() => this.maal()).observe(document.documentElement); matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => this.tema()); matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { this.ro = e.matches; }); new MutationObserver(() => this.tema()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    this.ui.oppdater(); document.body.classList.add('klar'); this._sist = performance.now(); requestAnimationFrame(t => this.bilde(t)); if (this.uten) this.ui.si('Nettleseren mangler WebGL2, så fargene er enklere enn de skulle vært.', 6000);
    await this._resten(); return this;
  }
  async _resten() {
    this._ned = Promise.race([(async () => { try { return (typeof globalThis.claude?.use === 'function' && await globalThis.claude.use('downloads')) || null; } catch { return null; } })(), new Promise(r => setTimeout(r, 5000, null))]);
    const [ly, mi, st, cl, ex] = await Promise.all(['./sound.js', './missions.js', './store.js', './claude.js', './export.js'].map(hent)); try { if (ly) { this.lyd = new ly.Lyd(); this.lyd.volum = this.innst.volum; this.lyd.paa = this.innst.lyd; if (this._trykket) this.lyd.start(); } } catch { this.lyd = new TomLyd(); }
    this.X = ex; if (mi) { this.M = mi; this.oppdragene = mi.OPPDRAG || []; try { this.dagens = mi.dagens?.(idag()) || null; } catch { this.dagens = null; } }
    if (st) this.L = await this.trygt(() => st.Lager.apne(), null) || this.L; const I = await this.trygt(() => this.L.hent('innst')); if (I) this.settInnst(I, false); this.framgang = await this.trygt(() => this.L.hent('framgang')) || {}; this.L.lytt?.(h => { if (h === 'melding' && this.L.melding) this.ui.si(this.L.melding, 6000); if (h === 'koblet') this.trygt(async () => { this.framgang = await this.L.hent('framgang') || this.framgang; this._begynnTekst(); }); }); this._begynnTekst();
    if (cl) this.C = await this.trygt(() => cl.Hjelper.apne(), null) || this.C; this.ferdig = true;
  }
  _begynnTekst() { $('begynn').textContent = Object.keys(this.framgang).length ? 'Fortsett' : 'Begynn'; }
  async trygt(f, ellers = null) { try { return await f(); } catch (e) { if (e?.name === 'LagerFeil' || e?.name === 'KodeFeil' || e?.name === 'HjelpFeil') this.ui?.si(e.message, 5000); else console.warn(e?.message || e); return ellers; } }

  // ---------- tema og innstillinger ----------
  tema(forst) { const t = document.documentElement.dataset.theme, lys = t ? /^(light|lys)$/.test(t) : matchMedia('(prefers-color-scheme: light)').matches, ny = lys ? 'lys' : 'mork'; if (!forst && ny === this.o.tema) return; this.o.tema = ny; if (forst) { this.vinkel = lys ? 90 : 0; this.o.filter = this.vinkel / 90; } else this.vriTil(lys ? 90 : 0); }
  settInnst(n, lagre = true) { Object.assign(this.innst, n); const I = this.innst; if ('folsom' in n) this.folsom = n.folsom; if ('tema' in n) { const d = document.documentElement; if (I.tema === 'auto') { if (this._egettema) delete d.dataset.theme; } else { d.dataset.theme = I.tema === 'lys' ? 'light' : 'dark'; this._egettema = true; } this.tema(); } this.lyd.volum = I.volum; if (this.lyd.paa !== I.lyd) this.lyd.paa = I.lyd; if (lagre) { clearTimeout(this._it); this._it = setTimeout(() => this.trygt(() => this.L.sett('innst', I)), 400); } }
  settO(n) { Object.assign(this.o, n); this.rordBilde(); }
  settForstorr(v) { this.forstorr = v; this.S.w.forstorr = v; for (const t of this.S.w.ting) if (t.fem) t.ganger = t._g * v; if (this.modus === 'pause') this.S.w.refresh(); this.rordBilde(); if (this.ui.gangerUt) this.ui.gangerUt.textContent = this.ganger(); }
  ganger() { const t = this._mest?.t || this.S.w.ting.find(t => t.fem), g = t ? t.ganger : this.forstorr; return g < .05 ? 'av' : `×${g < 9.5 ? g.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(g)}`; }

  // ---------- filteret ----------
  vriStopp() { this._vm = null; this._vf = 0; }
  vri(v) { const f = this.vinkel; this.vinkel = klem(v, 0, 90); if (Math.floor(f / 15) !== Math.floor(this.vinkel / 15)) this.lyd.klikk('tegn'); this._filterNytt(); }
  vriSlipp(f) { this._vf = klem(f, -500, 500); this._vm = null; if (Math.abs(this._vf) < 8) { this._vf = 0; const n = [0, 45, 90].find(q => Math.abs(q - this.vinkel) < 4); if (n !== undefined) this._vm = n; } this.rordBilde(); }
  vriTil(v) { this._vf = 0; this._vm = v; if (this.ro) { this.vinkel = v; this._vm = null; this._filterNytt(); } this.rordBilde(); }
  _filterNytt() { this.o.filter = this.vinkel / 90; this.rordBilde(); }
  _filterGang(dt) { if (this._vf) { this.vri(this.vinkel + this._vf * dt); this._vf *= Math.exp(-dt / .16); if (this.vinkel <= 0 || this.vinkel >= 90) this._vf *= -.22; if (Math.abs(this._vf) < 10) this.vriSlipp(0); } else if (this._vm !== null && this._vm !== undefined) { const d = this._vm - this.vinkel; this.vinkel += d * (1 - Math.exp(-dt / .11)); if (Math.abs(d) < .15) { this.vinkel = this._vm; this._vm = null; } this._filterNytt(); } }
  get lysbord() { return Math.sin(this.o.filter * Math.PI / 2) ** 2; }

  // ---------- kameraet ----------
  maal() { const v = this.view, B = document.documentElement.clientWidth || innerWidth, H = innerHeight; const nytt = B !== v.w || H !== v.h; v.w = B; v.h = H; v.dpr = this.dprMaks; const c = this.over, d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(B * d) || c.height !== Math.round(H * d)) { c.width = Math.round(B * d); c.height = Math.round(H * d); } this.od = d; this.smal = B < 760; if (nytt && !this._flyttet) this.tilpass(true); this.rordBilde(); }
  _kanter() { const { w, h } = this.view; if (this.side === 'aapning') return this.smal ? [16, h * .27, 40, h * .2] : [w * .44, 28, 90, 36]; const slutt = this.ui && !this.ui.slutt.hidden; if (this.smal) return [10, this.oppdrag ? 124 : 62, 36, slutt ? Math.min(h * .74, this.ui.slutt.offsetHeight || h * .5) + 12 : 188]; return [92, this.oppdrag ? 136 : 118, slutt ? 412 : 92, 104]; }
  tilpass(straks) {
    const { w, h } = this.view, r = this.ramme || this._rundtAlt(), [l, t, q, b] = this._kanter(), B = Math.max(60, w - l - q), H = Math.max(60, h - t - b), k = Math.min(B / (r[2] - r[0]), H / (r[3] - r[1])) * .98, m = { k, cx: (r[0] + r[2]) / 2 - (l - q) / 2 / k, cy: (r[1] + r[3]) / 2 + (t - b) / 2 / k }; if (this.side !== 'aapning') { const bunn = r[1] + (h / 2 - b) / k; m.cy += (bunn - m.cy) * (this.side === 'benk' ? .8 : .5); } // helst med bakken nær tommelen, og plass til å bygge over
    this._flyttet = false; if (straks || this.ro) { Object.assign(this.view, m); this.maalv = null; } else this.maalv = m; this.rordBilde();
  }
  _rundtAlt() { const w = this.S.w, B = w.bredde, r = [-B / 2, -B * .045, B / 2, B * .54]; for (const t of w.ting) { if (t.type === 'presse') { r[3] = Math.max(r[3], Math.min(B, t.y + B * .08)); continue; } const b = G.bounds(w.verdensflate(t)); if (t.type !== 'fast') { r[0] = Math.min(r[0], b[0]); r[2] = Math.max(r[2], b[2]); r[1] = Math.min(r[1], b[1]); } else r[1] = Math.min(r[1], Math.max(b[1], b[3] - B * .06)); if (b[3] < B * 1.5) r[3] = Math.max(r[3], b[3]); } if (this.oppdrag?.o.sone) { const s = this.oppdrag.o.sone; r[0] = Math.min(r[0], s[0]); r[1] = Math.min(r[1], s[1]); r[2] = Math.max(r[2], s[2]); r[3] = Math.max(r[3], s[3]); } return r; }
  sk(x, y) { const v = this.view; return [v.w / 2 + (x - v.cx) * v.k, v.h / 2 - (y - v.cy) * v.k]; }
  verden(sx, sy) { const v = this.view; return [v.cx + (sx - v.w / 2) / v.k, v.cy - (sy - v.h / 2) / v.k]; }
  zoom(f, sx = this.view.w / 2, sy = this.view.h / 2) { const v = this.view, B = this.S.w.bredde, p = this.verden(sx, sy); v.k = klem(v.k * f, v.w / B / 5, v.w / B * 60); const q = this.verden(sx, sy); v.cx = klem(v.cx + p[0] - q[0], -2.5 * B, 2.5 * B); v.cy = klem(v.cy + p[1] - q[1], -1.5 * B, 3 * B); this.maalv = null; this._flyttet = true; this.rordBilde(); }
  panorer(dx, dy) { const v = this.view, B = this.S.w.bredde; v.cx = klem(v.cx - dx / v.k, -2.5 * B, 2.5 * B); v.cy = klem(v.cy + dy / v.k, -1.5 * B, 3 * B); this.maalv = null; this._flyttet = true; this.rordBilde(); }
  // Samme ruter som målepapiret: tier-potenser, og fem av dem når de blir for tette
  rute() { const s = 10 ** -Math.floor(Math.log10(this.view.k / 4.6)); return s * this.view.k < 9 ? s * 5 : s; }

  // ---------- løkka ----------
  rordBilde(ms = 250) { this.rord = Math.max(this.rord, performance.now() + ms); }
  bilde(naa) {
    requestAnimationFrame(t => this.bilde(t)); if (document.hidden) { this._sist = naa; return; } const raa = (naa - this._sist) / 1000, dt = klem(raa, 0, .1); this._sist = naa; const gar = this.modus === 'gar' && !this.stans && !this.film && !this.slanking;
    this._filterGang(dt); if (this.maalv) { const m = this.maalv, v = this.view, f = 1 - Math.exp(-dt / .075); v.k *= (m.k / v.k) ** f; v.cx += (m.cx - v.cx) * f; v.cy += (m.cy - v.cy) * f; if (Math.abs(m.k / v.k - 1) < .001 && Math.hypot(m.cx - v.cx, m.cy - v.cy) * v.k < .3) this.maalv = null; this.rordBilde(); }
    if (gar) { this.akk += Math.abs(dt - STEG) < .004 ? STEG : dt; let n = 0; const f = naa < this.sakteTil ? .25 : this.sakte ? .25 : 1; while (this.akk >= STEG * .999 && n < 3) { this.steg(STEG * f); this.akk -= STEG; n++; if (this.modus !== 'gar') break; } if (n === 3) this.akk = Math.min(this.akk, STEG); this.o.tid += dt * f; if (n) this._husk(); this.rordBilde(60); this._takt(raa); }
    if (!gar && !this.film && naa > this.rord && !this.smuler.length) return; this.tegn(naa, dt);
  }
  // Går det for tregt, tegner vi litt grovere i stedet for å hakke
  _takt(dt) { this._tk = (this._tk || .016) * .96 + Math.min(.1, dt) * .04; if (this._tk > .03 && this.dprMaks > 1 && this.o.tid - (this._tt || 0) > 2) { this.dprMaks = Math.max(1, this.dprMaks * .8); this.view.dpr = this.dprMaks; this._tt = this.o.tid; this._tk = .016; } }
  steg(h) {
    const { S, lyd } = this, w = S.w; if (this.side === 'aapning') this._gyng(w); w.step(h); let status = null; const R = this.oppdrag?.runde; if (R) { status = R.step(h); this.oppdrag.svar = status; }
    for (const e of w.drain()) { lyd.hendelse(e, w); if (e.type === 'brudd') this._brudd(e); else if (e.type === 'ut' && this.valgt?.ting === e.ting.id) this.valgt = null; } lyd.bilde(w, h); if (status && status.status !== 'gar' && !this.oppdrag.ferdig) { this.oppdrag.ferdig = true; status.status === 'klart' ? this._klart(status) : this._ikkeKlart(status); }
  }
  _gyng(w) { const l = w.ting.find(t => t.merke === 'lodd'); if (!l || w.grip) return; const v = l.pb.getLinearVelocity().x, F = .035 * l.kg * w.g * w.S * Math.sign(v || 1); if (Math.abs(v) < .3 * w.S * .9) l.pb.applyForceToCenter({ x: F, y: 0 }, true); }

  // ---------- slank den ----------
  async slank(o = {}) { // o.scene og o.id når det gjelder noe annet enn byggverket ditt (naturens svar på et oppdrag)
    if (this.slanking) return; const m = await hent('./slankvis.js'); if (!m) return; let id = o.id; if (!o.scene) { if (this.modus !== 'bygger') this.spol({ straks: true }); const v = this.valgteTing()[0]; id = (v?.type === 'del' ? v : this.S.w.ting.filter(t => t.type === 'del').sort((a, b) => b.areal - a.areal)[0])?.id; if (!id) { this.ui.si('Tegn noe først.'); return; } }
    this.valgt = null; this.ui._valg(); this.ui.visKort(null); const S = this.slanking = new m.Slanking(o.scene || this.S.w.save(), id, { forstorr: this.forstorr, melding: () => { if (this.slanking !== S) return; this.ui.visSlank(S, o); this.rordBilde(400); if (S.fase === 'vokser' && S.trinn.length % 6 === 1) this.lyd.klikk('kutt'); if (S.fase === 'ferdig') this.lyd.klikk('klar'); } }); this.ui.visSlank(S, o); this.rordBilde(400);
    const feil = await S.start(); if (feil && this.slanking === S) { this.slankSlutt(); this.ui.si(feil, 6000); }
  }
  slankSlutt(bruk) {
    const S = this.slanking; if (!S) return; this.slanking = null; this.ui.visSlank(null); if (bruk && S.svar) { const t = this.S.w.ting.find(t => t.id === S.id); if (t) { this.S.husk(); this.S._bytt(t, [S.flateIVerden()]); this.endret('sett'); this.slipp(); } } S.avbryt(); this.rordBilde(400);
  }
  naturensSvar(o) { let w; try { w = this.M.bygg(o, o.start); } catch { return; } const t = w.ting.filter(t => t.type === 'del' && !t.laast).sort((a, b) => b.areal - a.areal)[0]; if (t) this.slank({ scene: w.save(), id: t.id, din: this.framgang[o.id]?.kg, bare: true, tilbake: true }); }
  // Hvor mange dager på rad du har klart dagens (i dag teller når den er klart)
  dagerPaaRad() { let n = 0; const d = new Date(); for (let i = 0; i < 400; i++) { const k = 'dagens-' + `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (this.framgang[k]) n++; else if (i) break; d.setDate(d.getDate() - 1); } return n; }
  resultattekst(o, kg, st) { return `Bære eller briste, ${new Date().toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}\n${o.navn}: ${vekt(kg)} ${'★'.repeat(st)}${'☆'.repeat(3 - st)}${this.dagerPaaRad() > 1 ? `\n${this.dagerPaaRad()} dager på rad` : ''}`; }
  // ---------- jordskjelv ----------
  skjelv(a) {
    if (this.slanking) return; const vent = this.modus !== 'gar'; if (vent) this.slipp(); const w = this.S.w; this.lyd.klikk('kutt'); w.skjelv = { a, f: 2.3 * (1.2 / w.bredde) ** .25, sek: 5.5, t: vent ? -.9 : 0 }; this.rordBilde();
  }
  // ---------- fra bilde ----------
  velgFoto() { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => { if (i.files?.[0]) this.foto(i.files[0]); }; i.click(); }
  async foto(blob) {
    const m = await hent('./foto.js'); if (!m || !/^image\//.test(blob?.type || '')) return; let b; try { b = await m.les(blob); } catch { this.ui.si('Bildet lar seg ikke lese. Prøv et vanlig foto (JPG eller PNG).', 5000); return; }
    if (this.side !== 'benk') this.nyBenk(this.benk); this.ui.visFoto(b, m);
  }
  leggFoto(F, mat) {
    if (this.modus !== 'bygger') this.spol({ straks: true }); const w = this.S.w, B = w.bredde; let y = 0; for (const f of F) { const b = G.bounds(f); for (const t of w.ting) if (t.flate && t.type !== 'presse') { const q = G.bounds(w.verdensflate(t)); if (q[0] < b[2] && q[2] > b[0]) y = Math.max(y, q[3]); } } if (y > B * .35) y = 0; this.S.husk(); this.mat = mat; let n = 0; for (const f of F) n += this.S.leggTil(G.translate(f, 0, y + B * .0006), { mat, egen: true }).length; this.endret('sett'); this.velgVerktoy('hand', true); this.tilpass(); this.ui.si(n ? 'Der står den. Legg på en last og slipp.' : 'Det ble ikke noe av den. Prøv tykkere strek.', 4500);
  }
  // Følsomme farger: er lasten lav, skrus fargene opp så mønsteret synes likevel. Stripa følger med, så tallene er like riktige.
  _folsomhet(dt) {
    if (this.o.visning !== 'lys' || this.folsom === false) { this.o.styrke = 1; return; } const m = this._mest; if (!m || !(m.t.maks > .004)) return;
    const maal = klem(2.6 / (m.t.maks * m.t.mat.orden), 1, 14), s = this.o.styrke || 1, n = s * (maal / s) ** (1 - Math.exp(-dt / (maal < s ? .25 : .7))); if (Math.abs(n / s - 1) > 2e-4) { this.o.styrke = Math.abs(n / maal - 1) < .004 ? maal : n; this.rordBilde(80); }
  }
  tegn(naa, dt) {
    const sl = this.slanking?.verden, w = sl || (this.film ? this._filmGang(naa) : this.S.w), v = this.view; let V = v; if (this.rist && !this.ro) { const u = (naa - this.rist.t) / 220; if (u >= 1) this.rist = null; else { const a = 3.2 * (1 - u) ** 2 * this.rist.s; V = { ...v, cx: v.cx + a * Math.sin(u * 31) / v.k, cy: v.cy + a * Math.cos(u * 27) / v.k }; } }
    if (w.skjelv?.x && !this.ro) V = { ...V, cx: V.cx - w.skjelv.x }; const o = this._o(); try { this.r?.draw(w, V, o); } catch (e) { if (!this._tf) { this._tf = true; console.warn('Tegning:', e); } } this._mest = this.film ? null : this._finnMest(w, sl); this._folsomhet(dt); this._over(V, w, naa, o, dt); const L = this.lysbord; if (L > .2 !== this._lb) { this._lb = L > .2; document.body.classList.toggle('lysbord', this._lb); } this.ui.visFilter(this.vinkel, L, this.o.natrium); this.ui.visStripe(this._mest); this.ui.vekten(); if (this.oppdrag?.svar && this.modus !== 'bygger') this.ui.visDelmal(this.oppdrag.svar.delmal); if (this.ui.gangerUt?.isConnected) { const g = this.ganger(); if (this.ui.gangerUt.textContent !== g) this.ui.gangerUt.textContent = g; }
  }
  _o() { return { ...this.o, ro: this.ro, tid: performance.now() / 1000 }; }
  _finnMest(w, sl) { if (this.modus === 'bygger' && !sl) return null; let b = null, m = 0; for (const t of w.ting) if (t.fem && t.maks > m) { m = t.maks; b = t; } if (!b || !(b.maksPunkt >= 0)) return null; const i = b.maksPunkt, s = [b._s[3 * i], b._s[3 * i + 1], b._s[3 * i + 2]], P = principal(...s), M = b.mat, st = P[0] / M.ft > -P[1] / M.fc; return { t: b, bruk: b.bruk > m ? b.bruk : m, sig: M.fy ? Math.sign(P[0] + P[1]) * Math.sqrt(P[0] ** 2 - P[0] * P[1] + P[1] ** 2) : st ? P[0] : P[1], lok: [b.fem.x[i], b.fem.y[i]], i }; }
  // Et punkt i tingens egne koordinater slik det ser ut på skjermen, med bøyningen
  _synlig(t, x, y, V = this.view) { let ux = 0, uy = 0; if (t.fem && t.u) { const u = t.fem.sample(t.u, 2, x, y); if (u) { ux = u[0] * t.ganger; uy = u[1] * t.ganger; } } const f = t.vis || { x: 0, y: 0, a: 0 }, a = t.a + f.a, c = Math.cos(a), s = Math.sin(a), X = x + ux, Y = y + uy, px = t.x + f.x + c * X - s * Y, py = t.y + f.y + s * X + c * Y; return [V.w / 2 + (px - V.cx) * V.k, V.h / 2 - (py - V.cy) * V.k]; }

  // ---------- det som tegnes utenpå ----------
  lapp(p, tekster, feil, fast) { this.lapper.push({ p, t: tekster, feil, fast }); }
  _over(V, w, naa, o, dt) {
    const x = this.x, T = PAA[this.lysbord > .2 ? 'lys' : 'mork'], { w: B, h: H } = this.view; x.setTransform(this.od, 0, 0, this.od, 0, 0); x.clearRect(0, 0, B, H); this.lapper = []; this.anslag = 0; const Vo = { ...V, dpr: this.od };
    if (this.slanking) { this._tegnSlank(x, T, V); return; } if (this.film) return; const sone = this.oppdrag?.o.sone; if (sone && this.modus === 'bygger') { const [a, b] = this.sk(sone[0], sone[3]), [c, d] = this.sk(sone[2], sone[1]); x.setLineDash([2, 5]); x.strokeStyle = T.dempet; x.lineWidth = 1; x.strokeRect(a, b, c - a, d - b); x.setLineDash([]); } this._maalmerker(x, T);
    if (this.modus === 'bygger') this._sprekker(x, T); if (o.kraftlinjer) try { this.linjer?.kraftlinjer(x, w, Vo, o); } catch { this.o.kraftlinjer = false; } if (this.krefter && this.modus !== 'bygger') try { this.linjer?.piler(x, w, Vo, o); } catch { this.krefter = false; }
    const m = this._mest; if (m && m.bruk > .03 && m.bruk <= .86) { const [u, q] = this._synlig(m.t, ...m.lok, V); x.lineWidth = 3.5; x.strokeStyle = T.bak; x.beginPath(); x.arc(u, q, 5.5, 0, 7); x.stroke(); x.lineWidth = 1.5; x.strokeStyle = T.na; x.stroke(); }
    if (this.smuler.length) this._smulegang(x, T, dt, V); if (this.snitt) this._tegnSnitt(x, T, V); else this.ui.visSnitt(null); for (const f of this.folere) this._tegnFoler(x, T, f, V, true); const s = this.v.svev, hold = this.foler || (this.verktoy === 'foler' && s ? { x: s.x, y: s.y } : null); if (hold) this._tegnFoler(x, T, hold, V);
    if (w.skjelv?.ax !== undefined && this.modus === 'gar') { const S = this.seis ||= []; S.push(w.skjelv.ax / (w.g || 9.81)); if (S.length > 150) S.shift(); const L = Math.min(300, B * .5), X0 = (B - L) / 2, Y0 = H - (this.smal ? 214 : 112); x.strokeStyle = T.na; x.lineWidth = 1.5; x.beginPath(); S.forEach((a, i) => { const X = X0 + L * i / 150, Y = Y0 - klem(a, -1, 1) * 26; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); } else if (this.seis?.length) this.seis = [];
    this._vink(x, T, naa); if (this.side !== 'aapning') this.v.tegn(x, T); this._lapper(x, T);
  }
  _tegnSlank(x, T, V) { // omrisset av det du begynte med
    const S = this.slanking, t = S.t; if (!t || !S.vis) return; const c = Math.cos(t.a), s = Math.sin(t.a); x.setLineDash([3, 5]); x.strokeStyle = T.dempet; x.lineWidth = 1; x.beginPath(); for (const r of t.flate) { r.forEach((p, i) => { const X = V.w / 2 + (t.x + c * p[0] - s * p[1] - V.cx) * V.k, Y = V.h / 2 - (t.y + s * p[0] + c * p[1] - V.cy) * V.k; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); } x.stroke(); x.setLineDash([]);
  }
  // Aller første oppdrag: en strek som tegner seg selv, til du gjør det samme
  _vink(x, T, naa) {
    const O = this.oppdrag, f = O && O.o === this.oppdragene[0] && !Object.keys(this.framgang).length && this.modus === 'bygger' && !this.v.a && !this.S.fortid.length && this.S.w.masse() === 0 && this.verktoy === 'strek' && O.o.losning?.ting[0]; if (!f) { this._vt = null; return; }
    const b = f.lokal ? G.bounds(G.transform(f.flate, f.x, f.y, f.a || 0)) : G.bounds(f.flate), y = (b[1] + b[3]) / 2; this._vt ??= naa + 900; this.rordBilde(500); const t = (naa - this._vt) / 1000; if (t < 0) return; const u = this.ro ? .8 : t % 2.8, p = klem(u / 1.3, 0, 1), e = p * p * (3 - 2 * p), A = this.sk(b[0], y), B = this.sk(b[0] + (b[2] - b[0]) * e, y), h = Math.max(6, (b[3] - b[1]) * this.view.k);
    x.globalAlpha = klem(u < .2 ? u * 5 : (2.5 - u) * 3, 0, 1); x.fillStyle = 'rgba(255,178,26,.14)'; x.strokeStyle = T.na; x.lineWidth = 1.5; x.setLineDash([6, 4]); x.beginPath(); x.rect(A[0], A[1] - h / 2, B[0] - A[0], h); x.fill(); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(B[0], B[1], 9, 0, 7); x.fillStyle = T.na; x.fill(); x.globalAlpha = 1; const m = this.sk((b[0] + b[2]) / 2, y); this.lapp({ sx: m[0], sy: m[1] + 78 }, ['Dra fra side til side'], false, true);
  }
  _maalmerker(x, T) { const O = this.oppdrag; if (!O) return; for (const m of O.o.mal) { if (m.type === 'fram') { const [u, y] = this.sk(m.x, O.maal0 ?? 0); x.strokeStyle = T.na; x.lineWidth = 1.5; x.beginPath(); x.moveTo(u, y); x.lineTo(u, y - 46); x.lineTo(u + 20, y - 39); x.lineTo(u, y - 32); x.stroke(); } if (m.type === 'brudd') { const [u, y] = this.sk(m.x, m.y); x.strokeStyle = T.na; x.lineWidth = 1.5; x.setLineDash([5, 4]); x.beginPath(); x.arc(u, y, m.r * this.view.k, 0, 7); x.stroke(); x.setLineDash([]); } } }
  _sprekker(x, T) {
    const S = this.S.sprekker, W = this.S.w; S.forEach((q, i) => {
      const t = W.ting.find(t => t.id === q.id); if (!t) return; q.bit ||= q.stier.map(st => { // bare det som ligger inne i formen, og litt utenfor i hver ende
        const L = st.reduce((s, p, j) => (j ? s + Math.hypot(p[0] - st[j - 1][0], p[1] - st[j - 1][1]) : 0), 0), n = Math.max(1, L / (W.bredde * .0015)), ut = []; let naa = null; for (let j = 1; j < st.length; j++) { const a = st[j - 1], b = st[j], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / L * n)); for (let k = 0; k <= m; k++) { const p = [a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]; if (G.inside(t.flate, ...p)) (naa ||= (ut.push([]), ut[ut.length - 1])).push(p); else naa = null; } } return ut;
      }).flat();
      x.globalAlpha = i ? .5 : 1; for (const st of q.bit) { const P = st.map(p => this.sk(...W._ver(t, p))); if (P.length < 2) continue; if (!i) for (const a of [0, P.length - 1]) { const u = P[Math.abs(a - Math.min(4, P.length - 1))], d = Math.hypot(P[a][0] - u[0], P[a][1] - u[1]) || 1; P[a ? 'push' : 'unshift']([P[a][0] + (P[a][0] - u[0]) / d * 11, P[a][1] + (P[a][1] - u[1]) / d * 11]); } x.lineJoin = 'round'; for (const [f, b] of [[T.bak, 5.5], [T.brudd, 2.2]]) { x.strokeStyle = f; x.lineWidth = i ? b * .7 : b; x.beginPath(); P.forEach((p, j) => (j ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); } }
    }); x.globalAlpha = 1;
  }
  _smulegang(x, T, dt, V) { const g = this.S.w.g, B = this.S.w.bredde; for (const s of this.smuler) { s.t += dt; s.vy -= Math.min(g, B * 5) * dt; s.x += s.vx * dt; s.y += s.vy * dt; const u = V.w / 2 + (s.x - V.cx) * V.k, y = V.h / 2 - (s.y - V.cy) * V.k, r = Math.max(1, s.r * V.k); x.globalAlpha = klem(1.4 - s.t * 1.6, 0, .9); x.fillStyle = s.f; x.beginPath(); for (let i = 0; i < 5; i++) { const a = s.a + s.t * s.w + i * 1.2566; x.lineTo(u + r * Math.cos(a) * (i % 2 ? .7 : 1), y + r * Math.sin(a) * (i % 2 ? 1 : .75)); } x.fill(); } x.globalAlpha = 1; this.smuler = this.smuler.filter(s => s.t < .9); }

  // Snittet: linja, spenningene som en tegnet figur inntil den, og tallene i panelet
  _tegnSnitt(x, T, V) {
    const q = this.snitt, w = this.S.w; let t = w.ting.find(t => t.id === q.id && t.fem); if (!t) { t = this._snittDel(q.va, q.vb); if (!t) { this.snitt = null; this.ui.visSnitt(null); return; } Object.assign(q, { id: t.id, a: w._lok(t, q.va), b: w._lok(t, q.vb) }); } q.va = w._ver(t, q.a); q.vb = w._ver(t, q.b);
    const r = t.fem.section(t._s, t.t, ...q.a, ...q.b, 200); if (!r) { this.snitt = null; this.ui.visSnitt(null); return; } const L = r.L, ex = (q.b[0] - q.a[0]) / L, ey = (q.b[1] - q.a[1]) / L, P = s => [q.a[0] + ex * s, q.a[1] + ey * s], pa = this._synlig(t, ...P(r.q0 + (r.q1 - r.q0) * .02), V), pb = this._synlig(t, ...P(r.q1 - (r.q1 - r.q0) * .02), V), l = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 1, d = [(pb[0] - pa[0]) / l, (pb[1] - pa[1]) / l], tynn = this.modus === 'bygger'; let n = [-d[1], d[0]]; if (n[0] < -.01 || (Math.abs(n[0]) < .01 && n[1] > 0)) n = [-n[0], -n[1]];
    x.strokeStyle = T.bak; x.lineWidth = 4.5; const kryss = () => { x.beginPath(); x.moveTo(pa[0] - d[0] * 14, pa[1] - d[1] * 14); x.lineTo(pb[0] + d[0] * 14, pb[1] + d[1] * 14); x.stroke(); }; kryss(); x.strokeStyle = T.na; x.lineWidth = 1.6; kryss();
    const hoy = r.q1 - r.q0, tekst = `${t.mat.navn}, ${lengde(hoy)} × ${lengde(t.t)}`; if (tynn) { this.ui.visSnitt({ tom: true }, tekst); return; } let m = 0, s0 = Infinity, s1 = -Infinity, i0 = 0, i1 = 0; r.pts.forEach((p, i) => { m = Math.max(m, Math.abs(p.sn)); if (p.sn < s0) { s0 = p.sn; i0 = i; } if (p.sn > s1) { s1 = p.sn; i1 = i; } });
    // Skalaen følger mykt etter, men aldri så liten støy blir til store utslag
    const ref = Math.max(m, (t.mat.fy || t.mat.ft) * .01); q.sk = q.sk ? q.sk + (ref - q.sk) * .15 : ref; const mm = (this.smal ? 46 : 64) / Math.max(q.sk, m * .9), Q = p => { const u = (p.q - r.q0) / hoy, b = [pa[0] + (pb[0] - pa[0]) * u, pa[1] + (pb[1] - pa[1]) * u], e = p.sn * mm; return [b[0] + n[0] * e, b[1] + n[1] * e, b[0], b[1], p.sn]; }, K = r.pts.map(Q);
    x.fillStyle = T.bak; x.beginPath(); x.moveTo(K[0][2], K[0][3]); for (const k of K) x.lineTo(k[0], k[1]); x.lineTo(K[K.length - 1][2], K[K.length - 1][3]); x.closePath(); x.fill();
    for (const [ft, f] of [[1, T.strekk], [-1, T.trykk]]) { x.fillStyle = f; x.strokeStyle = f; x.globalAlpha = .3; x.beginPath(); x.moveTo(K[0][2], K[0][3]); for (const k of K) k[4] * ft > 0 ? x.lineTo(k[0], k[1]) : x.lineTo(k[2], k[3]); x.lineTo(K[K.length - 1][2], K[K.length - 1][3]); x.closePath(); x.fill(); x.globalAlpha = .75; x.lineWidth = 1; x.beginPath(); const hopp = Math.max(1, Math.round(K.length / (l / 7))); for (let i = Math.floor(hopp / 2); i < K.length; i += hopp) { const k = K[i]; if (k[4] * ft > 0) { x.moveTo(k[2], k[3]); x.lineTo(k[0], k[1]); } } x.stroke(); x.globalAlpha = 1; x.lineWidth = 2; x.beginPath(); let paa = false; for (const k of K) if (k[4] * ft > 0) { paa ? x.lineTo(k[0], k[1]) : x.moveTo(k[0], k[1]); paa = true; } else paa = false; x.stroke(); }
    const merk = i => { const k = K[i], f = Math.abs(k[4]) < m * .06; if (f) return; const s = Math.sign(k[4]); this.lapper.push({ rett: [k[0] + n[0] * 8 * s, k[1] + n[1] * 8 * s], side: n[0] * s, t: [med(k[4], mpa)], farge: k[4] > 0 ? T.strekk : T.trykk }); }; merk(i1); merk(i0);
    // Fortegn slik det læres bort: N strekk, V dreier med klokka, M strekk på undersiden (eller på høyre side av noe som står)
    this.ui.visSnitt({ N: r.N, V: -r.V, M: r.M, s0, s1, side: q.side, liten: Math.max(.5, m * hoy * t.t * .004), litenM: m * hoy * hoy * t.t * .002, pts: r.pts, q0: r.q0, q1: r.q1 }, tekst);
  }
  _snittDel(a, b) { const w = this.S.w; for (const x of [.5, .4, .6, .3, .7, .2, .8, .1, .9, .05, .95]) { const t = w.pick(a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x, 'del'); if (t) return t; } return null; }
  settSnitt(a, b) { if (Math.abs(b[1] - a[1]) >= Math.abs(b[0] - a[0]) ? b[1] > a[1] : b[0] < a[0]) [a, b] = [b, a]; const t = this._snittDel(a, b), w = this.S.w; if (!t) { this.ui.si('Dra streken tvers over noe du har tegnet.'); return; } const loddrett = Math.abs(b[1] - a[1]) >= Math.abs(b[0] - a[0]); this.snitt = { id: t.id, a: w._lok(t, a), b: w._lok(t, b), va: a, vb: b, side: loddrett ? ['på undersiden', 'på oversiden'] : ['på høyre side', 'på venstre side'] }; this.lyd.klikk('sett'); this.rordBilde(); }

  settFoler(x, y) { const n = 14 / this.view.k, i = this.folere.findIndex(f => { const t = this.S.w.ting.find(t => t.id === f.id); return t && Math.hypot(...[0, 1].map(j => this.S.w._ver(t, f.l)[j] - [x, y][j])) < n; }); if (i >= 0) this.folere.splice(i, 1); else { const t = this.S.w.pick(x, y, 'del'); if (!t) return; if (this.folere.length > 5) this.folere.shift(); this.folere.push({ id: t.id, l: this.S.w._lok(t, [x, y]) }); } this.lyd.klikk('sett'); this.ui._valg(); this.rordBilde(); }
  _tegnFoler(x, T, f, V, fast) {
    const w = this.S.w; let t, l; if (fast) { t = w.ting.find(q => q.id === f.id && q.fem); if (!t) { if (f.v) { const n = w.pick(...f.v, 'del'); if (n) { f.id = n.id; f.l = w._lok(n, f.v); } } return; } l = f.l; f.v = w._ver(t, l); } else { t = w.pick(f.x, f.y, 'del'); if (!t) { const [u, q] = this.sk(f.x, f.y); x.strokeStyle = T.dempet; x.lineWidth = 1.2; x.beginPath(); x.arc(u, q, 7, 0, 7); x.stroke(); return; } l = w._lok(t, [f.x, f.y]); }
    const s = t.fem.sample(t._s, 3, ...l); if (!s) return; const [s1, s2, a] = principal(...s), v = -(a + t.a + (t.vis?.a || 0)), [u, q] = this._synlig(t, ...l, V), m = Math.max(Math.abs(s1), Math.abs(s2), 1), bruk = utnyttelse(t.mat, ...s), pil = (val, vv) => { const L = 10 + 26 * Math.abs(val) / m, c = Math.cos(vv), z = Math.sin(vv), f = val > 0 ? T.strekk : T.trykk; if (Math.abs(val) < m * .04) return; for (const [fr, br] of [[T.bak, 5], [f, 2]]) { x.strokeStyle = fr; x.lineWidth = br; x.beginPath(); for (const e of [-1, 1]) { const p = [u + e * c * 5, q + e * z * 5], k = [u + e * c * L, q + e * z * L], [h, g] = val > 0 ? [k, p] : [p, k], d = Math.atan2(h[1] - g[1], h[0] - g[0]); x.moveTo(...g); x.lineTo(...h); x.moveTo(h[0] - 6 * Math.cos(d - .5), h[1] - 6 * Math.sin(d - .5)); x.lineTo(...h); x.lineTo(h[0] - 6 * Math.cos(d + .5), h[1] - 6 * Math.sin(d + .5)); } x.stroke(); } };
    if (this.modus !== 'bygger' && m > 100) { pil(s2, v + Math.PI / 2); pil(s1, v); } x.fillStyle = T.na; x.beginPath(); x.arc(u, q, 3, 0, 7); x.fill(); if (this.modus === 'bygger') { if (!fast) this.lapp({ sx: u, sy: q, beroring: f.beroring }, ['Slipp for å måle']); return; } let g = Math.round(a * 57.29578 + t.a * 57.29578) % 180; if (g > 90) g -= 180; if (g <= -90) g += 180;
    this.lapp({ sx: u, sy: q, beroring: f.beroring }, fast && this.smal ? [prosent(bruk)] : [`Størst ${med(s1, mpa)}`, `Minst  ${med(s2, mpa)}`, `Retning ${String(g).replace('-', '−')}°`, `${prosent(bruk)} av styrken`, ...(t.knekk > .1 ? [`Knekking ${prosent(t.knekk)}`] : [])]);
  }
  _lapper(x, T) {
    x.font = mono(11.5); x.textBaseline = 'middle'; const { w: B, h: H } = this.view; for (const l of this.lapper) {
      if (l.rett) { x.textAlign = l.side > .3 ? 'left' : l.side < -.3 ? 'right' : 'center'; const y = Math.abs(l.side) > .3 ? l.rett[1] : l.rett[1] + (l.rett[1] > H / 2 ? 8 : -8), b = x.measureText(l.t[0]).width; let X = l.rett[0]; if (l.side > .3 && X + b > B - 80) X = B - 80 - b; x.lineWidth = 5; x.strokeStyle = T.bak; x.lineJoin = 'round'; x.strokeText(l.t[0], X, y); x.fillStyle = l.farge; x.fillText(l.t[0], X, y); continue; }
      const b = Math.max(...l.t.map(s => x.measureText(s).width)) + 18, linje = 18, rad = l.t.length > 3 || l.t.some(s => s.startsWith('Størst')) ? l.t.length : 1, bb = rad === 1 ? l.t.reduce((s, t) => s + x.measureText(t).width + 18, 0) + 2 : b, h = rad * linje + 8, s = l.p; if (!s) continue; let X = s.sx + 16, Y = s.beroring ? s.sy - 58 - h : s.sy + 14; if (l.fast) { X = s.sx - bb / 2; Y = s.sy - h - 12; } if (X + bb > B - 10) X = (l.fast ? B - 10 : s.sx - 16) - bb; X = Math.max(8, X); Y = klem(Y, 58, H - h - 12); x.fillStyle = T.bak; x.fillRect(X, Y, bb, h); x.strokeStyle = l.feil ? T.brudd : T.svak; x.lineWidth = 1; x.strokeRect(X + .5, Y + .5, bb - 1, h - 1); x.textAlign = 'left'; x.fillStyle = l.feil ? T.brudd : T.tekst; let xx = X + 10; l.t.forEach((t, i) => { if (rad === 1) { if (i) { x.strokeStyle = T.svak; x.beginPath(); x.moveTo(xx - 9, Y + 5); x.lineTo(xx - 9, Y + h - 5); x.stroke(); } x.fillText(t, xx, Y + h / 2 + .5); xx += x.measureText(t).width + 18; } else x.fillText(t, X + 9, Y + 4 + linje * (i + .5)); });
    } x.textAlign = 'left';
  }

  // ---------- spole tilbake som film ----------
  _husk() { const w = this.S.w, s = this.spor[this.spor.length - 1], lik = s && s.T.length === w.ting.length && s.T.every((t, i) => t === w.ting[i]), T = lik ? s.T : [...w.ting], L = s && s.L.length === w.ledd.length && s.L.every((l, i) => l === w.ledd[i]) ? s.L : [...w.ledd], P = new Float32Array(T.length * 3); T.forEach((t, i) => { P[3 * i] = t.x; P[3 * i + 1] = t.y; P[3 * i + 2] = t.a; }); this.spor.push({ T, L, P }); if (this.spor.length > SPOR) this.spor = this.spor.filter((_, i) => i % 2 === 0); }
  spol(o = {}) {
    if (this.modus === 'bygger' || this.side === 'aapning' && !o.selv && !this.S.sprekker.length && !this.rort) return; const { S } = this, g = S.w; for (const t of g.ting) if (t.fem && !this._delvis(t)) this._minnes(t); this.v.avbryt(); g.release(); const mal = { bredde: g.bredde, handkraft: g.handkraft, g: g.g, kontakter: [], hendelser: [], grip: null, uknuselig: true };
    S.tilbake(); S.w.forstorr = this.forstorr; this.modus = 'bygger'; this._minnFargene(); this.valgt = null; this.sakteTil = 0; this.smuler = []; if (this.oppdrag) { this.oppdrag.runde = null; this.oppdrag.svar = null; this.oppdrag.ferdig = false; this.ui.visDelmal(null); this.ui.visSlutt(null); } this.ui.visKort(null); this.lyd.klikk('angre'); this.utgave++;
    if (!this.ro && this.spor.length > 4 && !o.straks) this.film = { t0: performance.now(), ms: klem(140 + this.spor.length * 1.6, 200, 460), spor: this.spor, mal, pr: new Map() }; this.spor = []; this.ui.oppdater(); this.rordBilde(700); if (this.side !== 'aapning' && !this._flyttet) this.tilpass(); if (this.side === 'aapning') { this.modus = 'gar'; S.slipp(); this.rort = false; $('oppfordring').textContent = 'Ta tak og dra.'; }
  }
  _filmGang(naa) {
    const f = this.film, u = klem((naa - f.t0) / f.ms, 0, 1), e = 1 - (u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2), i = Math.round(e * (f.spor.length - 1)), s = f.spor[i]; if (u >= 1) { this.film = null; this.rordBilde(); return this.S.w; } const pr = t => { let p = f.pr.get(t); if (!p) { p = Object.create(t); p.vis = { x: 0, y: 0, a: 0 }; p.g0 = t.ganger; f.pr.set(t, p); } return p; };
    const ting = s.T.map((t, j) => { const p = pr(t); p.x = s.P[3 * j]; p.y = s.P[3 * j + 1]; p.a = s.P[3 * j + 2]; if (t.fem) p.ganger = p.g0 * e; return p; }), W = this.S.w, ledd = s.L.map(l => { const p = pr(l), a = l.a && pr(l.a), b = l.b && pr(l.b); p.a = a; p.b = b; if (l.type === 'tau') { p.p = W._ver(a, l.la); p.q = W._ver(b, l.lb); } else [p.x, p.y] = W._ver(a, l.la); return p; }); return { ...f.mal, ting, ledd };
  }
  // Fargene fra forrige forsøk blir stående mens du bygger, så du ser hva som bar og hva som bare var med
  _delvis(t) { return !this.S.bygg?.ting.some(o => o.id === t.id); }
  _minnes(t, s = t._s) { this.minne.set(t.id, { n: t.fem.n, s: Float32Array.from(s) }); }
  _minnFargene() { for (const t of this.S.w.ting) { const m = t.fem && this.minne.get(t.id); if (m && m.n === t.fem.n) { t.s.set(m.s); t._s.set(m.s); t.rev++; } } }

  // ---------- slippe, pause, brudd ----------
  slippEllerPause() { if (this.side === 'aapning' || this.slanking) return; if (this.modus === 'gar') this.pause(); else this.slipp(); }
  slipp() {
    const { S } = this; if (this.film) this.film = null; if (this.modus === 'bygger') { this.v.avbryt(); S.slipp(); this.spor = []; this.minne.clear(); S.w.forstorr = this.forstorr; this._nyRunde(); this._lagreBygget(); if (!S.w.ting.some(t => t.dyn)) this.ui.si('Tegn noe først, så har tyngden noe å ta tak i.'); } this.modus = 'gar'; this.valgt = null; this.akk = STEG; this.lyd.start(); this.lyd.klikk('sett'); if (this.kortId !== 'hvorfor') this.ui.visKort(null); this.ui.oppdater(); this.rordBilde();
  }
  pause() { this.modus = 'pause'; this.S.w.release(); this.v.avbryt(); this.ui.oppdater(); this.rordBilde(); }
  _nyRunde() { const O = this.oppdrag; if (!O) return; O.ferdig = false; O.svar = null; try { O.runde = new this.M.Runde(O.o, this.S.w); } catch (e) { O.runde = null; console.warn(e?.message || e); } }
  sakteFilm() { this.sakte = !this.sakte; this.ui._knapper(); }
  pauseFor() { if (this.side !== 'aapning') this.stans = true; } fortsettFra() { this.stans = false; this._sist = performance.now(); this.rordBilde(); }
  tok() { this.rort = true; this.rordBilde(); } slapp() { this.rordBilde(); }

  _brudd(h) {
    const naa = performance.now(), { S } = this, forst = !S.sprekker.length, helt = !this._delvis(h.del); if (helt && h.del.fem) this._minnes(h.del); S.brudd(h); try { this.r.flash?.({ ...h, tid: naa / 1000 }); } catch { /* bare pynt */ }
    if (h.smuler && !this.ro) for (const s of h.smuler.slice(0, 40)) this.smuler.push({ x: s.x, y: s.y, r: s.r, vx: (Math.random() - .5) * .35 * S.w.bredde, vy: Math.random() * .25 * S.w.bredde, a: Math.random() * 6, w: (Math.random() - .5) * 14, t: 0, f: h.mat.farge });
    if (!this.ro) { if (naa > (this.sakteTil || 0) + 900) { this.sakteTil = naa + 600; this.rist = { t: naa, s: Math.min(1.4, .8 + (h.mat.sprutt || 0) * .3) }; } } if (forst) try { navigator.vibrate?.(18); } catch { /* ikke her */ } this.rordBilde(1000); if (this.oppdrag?.ferdig) return; this.utgave++;
    if (!forst) { this._ant = (this._ant || 1) + 1; return; } this._ant = 1; this.siste = h; if (this.side === 'aapning') { $('oppfordring').textContent = 'Den røk.'; setTimeout(() => { if (this.side === 'aapning' && this.siste === h && !this.S.w.grip && this.ui.mer?.hidden !== false) this.spol({ selv: 1 }); }, 7000); } this.ui.visKort({ slag: 'brudd', id: 'brudd', ...this.bruddtekst(h), knapper: [['Hvorfor?', () => this.hvorfor(h)], ['Spol tilbake', () => this.spol({ selv: 1 }), 'hoved']] });
  }
  bruddtekst(h) {
    const g = h.grunn, m = h.mat, navn = m.navn === '3D-print (PLA)' ? 'PLA' : m.navn.toLowerCase(), S = mpa(Math.abs(g.sigma), false), T = mpa(Math.abs(g.grense), false); if (g.slag === 'knekking') return { tittel: 'Knekte ut.', tekst: 'For slank i trykk.' }; if (g.slag === 'flyt') return { tittel: 'Stålet ga etter.', tekst: `${S} MPa, og det flyter ved ${T}.` };
    const sammen = Math.abs(g.sigma) < Math.abs(g.grense) * .96; if (sammen) return { tittel: g.slag === 'strekk' ? 'Røk av strekk og trykk sammen.' : 'Knust.', tekst: `${S} MPa ${g.slag} samtidig med ${g.slag === 'strekk' ? 'trykk' : 'strekk'} på tvers.` }; return { tittel: g.slag === 'strekk' ? 'Røk av strekk.' : 'Knust av trykk.', tekst: `${S} MPa, ${navn} tåler ${T}.` };
  }
  async hvorfor(h) { const ui = this.ui; ui.visMer('Ser på bruddet …'); const vis = r => { if (this.siste === h && !ui.kort.hidden) ui.visMer(r.lang || r.kort); }; const r = await this.trygt(() => this.C.forklar(h, this.S.w, { naar: vis })); if (r) vis(r); else ui.visMer('Kreftene ble større enn materialet tåler akkurat her. Gjør den tykkere der den røk, eller led kreftene en annen vei.'); }

  // ---------- redigering ----------
  bredde(v) { return this.br[v] * this.S.w.bredde; }
  breddeGrenser(v) { const B = this.S.w.bredde; return v === 'hull' ? [B * .006, B * .3] : [B * .005, B * .16]; }
  settBredde(v, m) { const [a, b] = this.breddeGrenser(v), n = klem(m, a, b), s = 10 ** Math.floor(Math.log10(n)) / (n < 2 * 10 ** Math.floor(Math.log10(n)) ? 20 : 10); this.br[v] = Math.round(n / s) * s / this.S.w.bredde; this.ui.breddeEndret(v); this.rordBilde(); }
  lov(v) { if (this.side === 'aapning') return v === 'hand'; const O = this.oppdrag; if (!O) return true; const L = O.o.verktoy || ['strek', 'frihand', 'boks', 'sirkel', 'kutt', 'bolt', 'feste', 'tau'], g = gruppeFor(v)?.id; if (g === 'hand' || g === 'maal' || v === 'kopi') return true; if (v === 'egen') return L.includes('bolt') || L.includes('feste'); return g === 'kutt' ? L.includes('kutt') : L.includes(v); }
  materialer() { return this.oppdrag ? this.oppdrag.o.mat || ['akryl'] : [...Object.keys(MATERIALER), 'fast']; }
  matfarge() { const T = PAA[this.lysbord > .2 ? 'lys' : 'mork'], lys = this.lysbord > .2, f = this.mat === 'fast' ? '#8c867b' : MATERIALER[this.mat].farge; return { strek: lys ? blandet(f, '#1c1710', .62) : blandet(f, '#ffffff', .15), fyll: f + (lys ? '59' : '2e'), T }; }
  vektAv(A) { return this.mat === 'fast' ? 0 : A * this.S.w.t * MATERIALER[this.mat].rho; }
  overVekt(A) { const m = this.oppdrag?.o.maksKg; return m ? this.S.w.masse() + this.vektAv(A) > m * 1.0005 : false; }
  kanter() { const n = performance.now(), W = this.S.w; if (this._kant && this._kw === W && this._ku === this.utgave && (this.modus !== 'gar' || n - this._kn < 120) && !this.v?.drar) return this._kant; this._kw = W; this._ku = this.utgave; this._kn = n; return (this._kant = W.ting.filter(t => t.type !== 'presse' && t.type !== 'hjul').map(t => { const f = W.verdensflate(t); return { t, b: G.bounds(f), ringer: f.map(q => { const N = q.length, h = []; for (let i = 0; i < N; i++) { const a = q[(i + N - 1) % N], b = q[i], c = q[(i + 1) % N], v = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); if (v > .5) h.push(b); } if (N > 14 && !h.length) h.push(G.centroid([q])); return { q, hjorner: h }; }) }; })); }

  endret(lyd, underveis) { this.utgave++; if (lyd) this.lyd.klikk(lyd); if (this.modus === 'pause') this.S.w.refresh(); if (this.modus === 'bygger') this._merkEndret(); this.rordBilde(); if (underveis) { this.ui.vekten(); return; } if (this.valgt?.ting && !this.valgteTing().length) this.valgt = null; this.ui.oppdater(); this._lagreSnart(); }
  _merkEndret() { for (const t of this.S.w.ting) if (t.fem) { t.maks = 0; t.bruk = 0; } }
  byggFlate(f) { const { S } = this; S.husk(); const fast = this.mat === 'fast', n = S.leggTil(f, { mat: this.mat, fast, egen: this.egen, sone: this.oppdrag?.o.sone }); if (!n.length) { S.glem(); this.lyd.klikk('feil'); this.ui.si(this.oppdrag?.o.sone && !G.intersection(f, [ramme2(this.oppdrag.o.sone)], S.w.tol).length ? 'Tegn innenfor den stiplede ruta.' : 'Her er det ikke plass, eller det ble for tynt.'); this.ui._knapper(); return; } if (this.modus === 'bygger') for (const t of n) this.minne.delete(t.id); this.endret('sett'); }
  kutt(k) { const { S } = this; S.husk(); const r = S.kutt(k); if (!r.truffet) { S.glem(); this.lyd.klikk('feil'); this.ui._knapper(); return; } this.endret('kutt'); }
  ledd(o) { const { S } = this, s = this.oppdrag?.o.sone, inne = p => !s || (p[0] >= s[0] - 1e-6 && p[0] <= s[2] + 1e-6 && p[1] >= s[1] - 1e-6 && p[1] <= s[3] + 1e-6); if (s && (o.type === 'tau' ? [o.a, o.b].some(p => !inne(p) && !S.w.pick(...p)) : !inne([o.x, o.y]) && S.w.ting.filter(t => S.w._i(t, o.x, o.y)).length < 2)) { this.ui.si('Fest noe innenfor den stiplede ruta.'); this.lyd.klikk('feil'); return; } S.husk(); const l = S.ledd(o); if (!l) { S.glem(); this.lyd.klikk('feil'); this.ui.si(o.type === 'tau' ? 'Et tau må holde i noe i minst den ene enden.' : 'Sett den på noe som kan flytte seg.'); this.ui._knapper(); return; } this.endret('sett'); }
  last(o) { const { S } = this; S.husk(); const t = S.settInn(o); if (!t) { S.glem(); return; } this.endret('sett'); }
  // Det øverste i punktet, også bolter og tau, med litt slingring for fingre
  treffAlt(p) {
    const w = this.S.w, r = (p.beroring ? 20 : 10) / this.view.k; let b = null, bd = r; for (const l of w.ledd) { if (l.laast) continue; const d = l.type === 'tau' ? (l.p ? G.segDist(p.x, p.y, ...l.p, ...l.q) * 1.4 : Infinity) : Math.hypot(l.x - p.x, l.y - p.y); if (d < bd) { bd = d; b = l; } } if (b) return { ledd: b };
    for (const [dx, dy] of RUNDT) for (let i = w.ting.length - 1; i >= 0; i--) { const t = w.ting[i]; if (!t.laast && w._i(t, p.x + dx * r * .7, p.y + dy * r * .7)) return { ting: t.gruppe ? w.ting.find(q => q.gruppe === t.gruppe && q.type === 'kasse') || t : t }; } return null;
  }
  velg(v) { this.valgt = v; if (v && this.verktoy !== 'hand') this.velgVerktoy('hand', true); this.ui._valg(); this.rordBilde(); }
  valgteTing() { const i = this.valgt?.ting; return i ? this.S.w.ting.filter(t => t.id === i || t.gruppe === i) : []; }
  flyttTing(T, dx, dy, da, p) { const { S } = this; if (Math.hypot(dx, dy) * this.view.k < .5 && !da) { this.rordBilde(); return; } S.husk(); S.flytt(T, dx, dy, da, p); this._minnFargene(); this.endret('sett'); }
  dreiValgt(r) { const T = this.valgteTing(); if (!T.length || T[0].type === 'kasse') return; const b = T.map(t => G.bounds(this.S.w.verdensflate(t)))[0]; this.flyttTing([...this.S.sammen(T[0])], 0, 0, r * Math.PI / 12, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); }
  kopierValgt() { const T = this.valgteTing(); if (!T.length) return; const { S } = this, d = 24 / this.view.k; S.husk(); const n = S.kopier([...S.sammen(T[0])], d, d); if (!n.length) { S.glem(); return; } this.valgt = { ting: n[0].gruppe || n[0].id }; this.endret('sett'); }
  slettValgt() { const { S } = this, v = this.valgt; if (!v) return; const x = v.ledd !== undefined ? S.w.ledd[v.ledd] : this.valgteTing()[0]; if (!x || x.laast) return; S.husk(); S.fjern(x); this.valgt = null; this.endret('kutt'); }
  angre() { this._tilbakeI('angre'); } gjorom() { this._tilbakeI('gjorom'); }
  _tilbakeI(h) { if (this.side === 'aapning' || this.v.a) return; const { S } = this, for_ = this.modus; for (const t of S.w.ting) if (t.fem && !this._delvis(t)) this._minnes(t); if (!S[h]()) return; this.film = null; S.w.forstorr = this.forstorr; this.modus = S.gaar ? (for_ === 'bygger' ? 'pause' : for_) : 'bygger'; this.valgt = null; this.spor = []; this.smuler = []; this._minnFargene(); this.ui.visKort(null); this.ui.visSlutt(null); if (S.gaar) { this._nyRunde(); if (this.modus === 'pause') { S.w.step(1e-3); S.w.refresh(); S.w.drain(); } } else if (this.oppdrag) { this.oppdrag.runde = this.oppdrag.svar = null; this.oppdrag.ferdig = false; this.ui.visDelmal(null); } this.endret('angre'); }

  velgGruppe(g) { const G2 = GRUPPER.find(q => q.id === g), L = G2.v.filter(v => this.lov(v)); if (!L.length) return; let v = this.sist[g]; if (!L.includes(v)) v = L[0]; if (gruppeFor(this.verktoy).id === g && L.length > 1) v = L[(L.indexOf(this.verktoy) + 1) % L.length]; this.velgVerktoy(v); }
  velgVerktoy(v, stille) { if (!this.lov(v)) return; this.v.avbryt(); if (v !== 'hand') this.valgt = null; this.verktoy = v; this.sist[gruppeFor(v).id] = v; this.over.dataset.v = v; if (!stille) this.lyd.klikk('sett'); this.ui._sprettLukk(); this.ui._verktoy(); this.ui._valg(); this.rordBilde(); }
  velgMat(m) { this.mat = m; this.lyd.klikk('sett'); this.ui._valg(); this.rordBilde(); }
  kgliste() { return storrelseFor(this.S.w.bredde).kg; }

  // ---------- scener ----------
  _nyScene(w, { ramme = null, modus = 'bygger', side = 'benk' } = {}) { this.slankSlutt(); this.v.avbryt(); this.S = new Bygg(w); tauplass(w); w.forstorr = this.forstorr; Object.assign(this, { side, modus, ramme, valgt: null, folere: [], foler: null, snitt: null, spor: [], film: null, smuler: [], siste: null, sakteTil: 0, akk: 0, rist: null, pressekraft: 0 }); this.minne.clear(); this.utgave++; document.body.dataset.side = side; this.ui.visKort(null); this.ui.visSlutt(null); this.ui.visSnitt(null); const L = this.kgliste(); if (!L.includes(this.kg)) this.kg = L[3]; if (!this.lov(this.verktoy)) this.velgVerktoy(this.lov(this.sist.tegn) ? this.sist.tegn : 'hand', true); this.maal(); this.tilpass(true); this.ui.oppdater(); this.rordBilde(); }
  lukkAapning() { $('aapning').hidden = true; this.over.focus({ preventScroll: true }); }
  visAapning() { this.oppdrag = null; this.ui.lukk(); this._nyScene(aapning(), { ramme: AAPNINGSRAMME, side: 'aapning', modus: 'gar' }); $('aapning').hidden = false; $('oppfordring').textContent = 'Ta tak og dra.'; this.S.slipp(); this.velgVerktoy('hand', true); this._begynnTekst(); this.tilpass(true); }
  begynn() { this.lyd.start(); this.lukkAapning(); const o = this.nesteOppdrag() || this.oppdragene[0]; if (o) this.startOppdrag(o); else this.forsok(FORSOK.find(f => f.id === 'bjelke')); }
  nesteOppdrag() { return this.oppdragene.find(o => !this.framgang[o.id]) || null; }
  nyBenk(n) { this.oppdrag = null; this.lukkAapning(); const s = n?.st || STORRELSER[1]; this.benk = n || { st: s, t: s.t, ty: { id: 'jord', g: 9.81 } }; if (!MATERIALER[this.mat] || n) this.mat = s.mat; this._nyScene(tomBenk({ bredde: s.bredde, t: n?.t || s.t, g: n?.ty.g ?? 9.81, mat: s.mat })); this.velgVerktoy(this.sist.tegn, true); this.byggnavn = ''; if (!this._sett) { this._sett = true; this.ui.si('Tegn noe, og trykk Slipp.', 5000); } }
  forsok(f) { this.oppdrag = null; this.lukkAapning(); const w = World.load(f.lag().save()); this._nyScene(w, { ramme: f.ramme }); if (f.visning) this.settO({ visning: f.visning }); this.velgVerktoy('hand', true); this.mat = w.mat; this.ui.oppdater(); this.ui.visKort({ slag: 'info', tittel: `${f.navn}.`, tekst: f.tekst, tid: 9000 }); if (f.slank) setTimeout(() => { if (!this.oppdrag && this.S.w === w) this.slank(); }, 500); }
  aapneScene(sc, navn) { this.oppdrag = null; this.lukkAapning(); let w; try { w = World.load(sc); } catch { this.ui.si('Scenen lar seg ikke åpne.'); return; } this._nyScene(w); this.velgVerktoy('hand', true); if (MATERIALER[w.mat]) this.mat = w.mat; this.byggnavn = navn || ''; this.ui.oppdater(); }

  startOppdrag(o, x = {}) {
    if (!this.M) return; this.lukkAapning(); this.oppdrag = null; const egne = x.egne || this._egne?.get(o.id); let w; try { w = this.M.bygg(o, egne || o.start || undefined); } catch (e) { console.warn(e); this.ui.si('Oppdraget lar seg ikke åpne.'); return; }
    this.oppdrag = { o, ...x, id: x.id || o.id, runde: null, svar: null, ferdig: false, maal0: this._bakke(w, o) }; this.hintN = 0; this.mat = o.mat?.[0] || 'akryl'; const f = this._alleBryggeramme(w, o); this._nyScene(w, { side: 'oppdrag', ramme: f }); this.velgVerktoy(this.lov(o.start && !egne ? 'visk' : 'strek') ? (o.start && !egne && this.lov('visk') ? 'visk' : 'strek') : GRUPPER.flatMap(g => g.v).find(v => v !== 'hand' && this.lov(v)) || 'hand', true); if (!egne) this.trygt(async () => { const l = await this.L.hent('oppdrag-' + o.id); if (l?.ting && this.oppdrag?.o === o && !this.S.fortid.length && this.modus === 'bygger') { (this._egne ||= new Map()).set(o.id, l); this.startOppdrag(o, { ...x, egne: l }); } });
  }
  _bakke(w, o) { const m = o.mal.find(m => m.type === 'fram'); if (!m) return 0; let y = -Infinity; for (const t of w.ting) if (t.type === 'fast') { const b = G.bounds(t.flate); if (b[0] <= m.x && b[2] >= m.x) y = Math.max(y, b[3]); } return Number.isFinite(y) ? y : 0; }
  _alleBryggeramme(w, o) { try { const r = this.M.ramme(o), B = w.bredde, m = B * .03; return [Math.max(-B / 2, r[0] - m), r[1] - m, Math.min(B / 2, r[2] + m), r[3] + m]; } catch { return null; } }
  egneTing(j = this.S.bygg || this.S.w.save()) { const ting = j.ting.filter(t => !t.laast), ledd = j.ledd.filter(l => !l.laast); return { ting, ledd }; }
  _lagreBygget() { const O = this.oppdrag; if (!O || O.fra === 'utkast') return; const e = this.egneTing(); (this._egne ||= new Map()).set(O.o.id, e); this.trygt(() => this.L.sett('oppdrag-' + O.o.id, e)); }
  _lagreSnart() { clearTimeout(this._ls); this._ls = setTimeout(() => this._lagreBygget(), 1200); }
  async hint() { const O = this.oppdrag; if (!O) return; const t = await this.trygt(() => this.C.tips(O.o, this.S.w)) || O.o.hint?.[this.hintN++ % (O.o.hint.length || 1)] || 'Slipp og se hvor fargene samler seg. Der trengs det mer.'; this.ui.visKort({ slag: 'info', tekst: t }); }
  _ikkeKlart(s) { const h = this.siste, brudd = h && this.S.sprekker.length, t = brudd ? this.bruddtekst(h) : { tittel: 'Ikke denne gangen.', tekst: '' }; this.lyd.klikk('feil'); this.ui.visKort({ slag: 'brudd', tittel: s.hvorfor || t.tittel, tekst: brudd ? `${t.tittel} ${t.tekst}` : t.tekst, knapper: [brudd && ['Hvorfor?', () => this.hvorfor(h)], ['Spol tilbake', () => this.spol(), 'hoved']].filter(Boolean) }); }
  async _klart(s) {
    const O = this.oppdrag, o = O.o, kg = s.kg ?? this.S.w.masse(), st = s.stjerner || this.M.stjerner(o, kg), f = this.framgang[o.id], rekord = !!f && kg < f.kg * .9995, egne = this.egneTing(); if (O.fra !== 'utkast') { this.framgang = { ...this.framgang, [o.id]: { stjerner: Math.max(st, f?.stjerner || 0), kg: Math.min(kg, f?.kg ?? Infinity), tid: Date.now() } }; this.trygt(() => this.L.sett('framgang', this.framgang)); }
    this.lyd.klikk('klar'); for (let i = 0; i < st; i++) setTimeout(() => this.lyd.klikk('stjerne'), 350 + i * 330); if (!this.ro) this._feire(); const i = this.oppdragene.indexOf(o), neste = i >= 0 ? this.oppdragene.slice(i + 1).find(q => !this.framgang[q.id]) || this.oppdragene[i + 1] || this.nesteOppdrag() : this.nesteOppdrag();
    this.ui.visKort(null); this.ui.visSlutt({ navn: o.navn, stjerner: st, kg, grenser: o.stjerner, maks: o.maksKg, laer: o.laer, rekord, neste: O.fra === 'utkast' ? null : neste, resultat: /^dagens-/.test(o.id) ? this.resultattekst(o, kg, st) : null, rad: /^dagens-/.test(o.id) ? this.dagerPaaRad() : 0, natur: st >= 1 && o.start?.ting?.length && o.mal.some(m => m.type === 'hold' || m.type === 'last') ? () => this.naturensSvar(o) : null, del: O.fra === 'utkast' ? () => this.delUtkast(o, egne) : null }); if (!this._flyttet) this.tilpass(); if (O.fra === 'utkast') return;
    await this.trygt(() => this.L.meldInn(o.id, kg, { ...this.S.bygg })); const T = await this.trygt(() => this.L.toppliste(o.id), []); if (this.oppdrag === O && T?.length > 1) this.ui.visToppliste(T);
  }
  // Filteret gjør en runde: mørkt felt, lyst felt og tilbake
  _feire() { const v = this.vinkel, mot = v > 45 ? 0 : 90; setTimeout(() => { this.vriTil(mot); setTimeout(() => this.vriTil(v), 620); }, 120); }
  lettere() { this.ui.visSlutt(null); this.spol(); if (this.lov('visk')) this.velgVerktoy('visk', true); this.ui.visKort({ slag: 'info', tekst: 'Fargene står igjen fra sist. Sag vekk det som er mørkt, det bærer nesten ikke.', tid: 6000 }); }

  // ---------- eget oppdrag ----------
  provUtkast(d, V) {
    const j = this.S.bygg || this.S.w.save(), kg = this.S.w.masse(), M = 'maal', dine = o => o.type === 'del' && !o.laast, id = V.t.gruppe || V.t.id, laast = new Set(j.ting.filter(o => !dine(o)).map(o => o.id)), rent = o => { const { laast: _, ...r } = o; return r; }, mats = [...new Set(j.ting.filter(dine).map(o => o.mat))];
    const o = { id: `egen-${Date.now().toString(36)}`, navn: d.navn, kapittel: 'Delte', tekst: d.tekst || V.navn + '.', hint: [], laer: '', scene: { bredde: j.bredde, g: j.g, t: j.t, mat: mats[0], ting: j.ting.filter(o => !dine(o)).map(o => ({ ...rent(o), ...(o.id === id && { merke: M }) })), ledd: j.ledd.filter(l => (!l.ai || laast.has(l.ai)) && (!l.bi || laast.has(l.bi))) }, mat: mats, maksKg: +d.kg.toPrecision(3), verktoy: ['strek', 'frihand', 'boks', 'sirkel', 'kutt', 'bolt', 'feste', 'tau'], sone: null, start: null, mal: [V.mal(M), { type: 'hel' }], stjerner: [+(Math.min(d.kg, kg * 1.08)).toPrecision(3), +(Math.min(d.kg, kg * 1.08) * .8).toPrecision(3)], losning: { ting: j.ting.filter(dine).map(rent), ledd: j.ledd.filter(l => !((!l.ai || laast.has(l.ai)) && (!l.bi || laast.has(l.bi)))) } };
    if (kg > d.kg * 1.0005) return `Løsningen din veier ${vekt(kg)}, og det er mer enn budsjettet.`; const f = this.M?.sjekk?.(o); if (f) return f; this.ui.lukk(); this.startOppdrag(o, { fra: 'utkast', egne: o.losning }); this.ui.visKort({ slag: 'info', tekst: 'Klar det selv én gang, så kan du dele det. Trykk Slipp.' }); return null;
  }
  async delUtkast(o) {
    if (!this.L.delt) { this.ui.visDel(); return; } // her finnes det ingen andre å dele med, så koden får gjøre jobben
    try { await this.L.delOppdrag(o, this.bildeAv(320)); this.ui.si('Delt. Alle som har siden, finner det under Oppdrag.', 4000); } catch (e) { if (e?.kode === 'venter') this.ui.si('Lagret. Sendes når du er på nett.', 4000); else { this.ui.visDel(); this.ui.si(e?.name === 'LagerFeil' ? e.message : 'Fikk ikke delt det. Kopier koden i stedet.', 6000); } }
  }

  // ---------- lagre, dele, eksportere ----------
  bildeAv(B = 320) { try { const v = { ...this.view, dpr: 1 }; this.r.draw(this.S.w, v, this._o()); const c = document.createElement('canvas'); c.width = B; c.height = Math.round(B * .66); const h = this.c.width * .66, y = Math.max(0, (this.c.height - h) / 2); c.getContext('2d').drawImage(this.c, 0, y, this.c.width, h, 0, 0, B, c.height); this.rordBilde(); return c.toDataURL('image/jpeg', .7); } catch { return null; } }
  async lagreBygg(navn) { this.byggnavn = navn; const id = await this.trygt(() => this.L.lagreBygg({ navn, scene: this.S.bygg || this.S.w.save(), bilde: this.bildeAv() })); if (id) this.ui.si(`Lagret «${navn}».`); }
  async aapneBygg(id) { const b = await this.trygt(() => this.L.hentBygg(id)); if (!b?.scene) return this.ui.si('Fikk ikke hentet byggverket.'); this.ui.lukk(); this.aapneScene(b.scene, b.navn); }
  async kode() { const m = await hent('./share.js'), O = this.oppdrag; if (!m) return null; return this.trygt(() => m.tilKode(O?.fra === 'utkast' ? O.o : { navn: this.byggnavn || undefined, scene: this.S.bygg || this.S.w.save() })); }
  async fraKode(t) { const m = await hent('./share.js'); if (!m) return; let r; try { r = await m.fraKode(t); } catch (e) { this.ui.si(e.message || 'Koden lar seg ikke lese.', 5000); return; } this.ui.lukk(); if (Array.isArray(r?.mal)) this.startOppdrag(r, { fra: 'delt' }); else this.aapneScene(r.scene || r, r.navn); }
  // På claude.ai går nedlasting gjennom evnen `downloads`. Ellers en vanlig lenke. Gir false når fila ikke ble lagret.
  async lastNed(blob, navn) {
    const d = await this._ned; if (d) { try { await d.save({ filename: navn, data: blob }); return true; } catch { return false; } }
    try { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = navn; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); return true; } catch { return false; }
  }
  async eksporter(f, T) { try { const X = this.X, navn = (X.filnavn?.(this.byggnavn || this.oppdrag?.o.navn || T.mat.navn) || 'del') + '.' + f, d = f === 'stl' ? X.stl(T.flate, T.t) : f === 'svg' ? X.svg(T.flate, { navn: this.byggnavn || T.mat.navn }) : X.dxf(T.flate), ok = await this.lastNed(new Blob([d], { type: { stl: 'model/stl', svg: 'image/svg+xml', dxf: 'application/dxf' }[f] }), navn); this.ui.si(ok ? `Laget ${navn}. Enhet: mm.` : 'Fila ble ikke lagret.'); } catch (e) { this.ui.si(e?.message || 'Fikk ikke laget fila.', 5000); } }
  async lagreBilde() {
    try { this.r.draw(this.S.w, this.view, this._o()); const c = document.createElement('canvas'), d = this.c.width / this.view.w, B = c.width = this.c.width, H = c.height = this.c.height, x = c.getContext('2d'); x.drawImage(this.c, 0, 0); const o = { ...this._o() }, T = PAA[this.lysbord > .2 ? 'lys' : 'mork']; x.setTransform(d, 0, 0, d, 0, 0); if (this.krefter && this.modus !== 'bygger') this.linjer?.piler(x, this.S.w, { ...this.view, dpr: d }, o); if (o.kraftlinjer) this.linjer?.kraftlinjer(x, this.S.w, { ...this.view, dpr: d }, o); x.setTransform(d, 0, 0, d, 0, 0);
      x.fillStyle = T.tekst; x.font = '800 22px "Schibsted Grotesk", sans-serif'; x.textBaseline = 'alphabetic'; x.fillText('Bære eller briste', 24, H / d - 24); const m = this.S.w.masse(), t = [this.oppdrag?.o.navn || this.byggnavn, m ? vekt(m) : '', this._mest ? `${prosent(this._mest.bruk)} av bruddlasten` : ''].filter(Boolean).join(', '); x.font = mono(12); x.fillStyle = T.dempet; x.textAlign = 'right'; x.fillText(t, B / d - 24, H / d - 26); const b = await (this.X?.png ? this.X.png(c) : new Promise(r => c.toBlob(r))); const ok = await this.lastNed(b, 'baere-eller-briste.png'); this.ui.si(ok ? 'Bildet er lagret.' : 'Bildet ble ikke lagret.'); } catch (e) { this.ui.si(e?.message || 'Fikk ikke laget bildet.'); }
  }
  tegnDel(c, t) { const x = c.getContext('2d'), s = getComputedStyle(c), f = G.bounds(t.flate), B = c.width, H = c.height, k = Math.min((B - 150) / (f[2] - f[0]), (H - 100) / (f[3] - f[1])), X = p => [B / 2 - 20 + (p[0] - (f[0] + f[2]) / 2) * k, H / 2 - 16 - (p[1] - (f[1] + f[3]) / 2) * k]; x.clearRect(0, 0, B, H); x.beginPath(); for (const r of t.flate) { r.forEach((p, i) => (i ? x.lineTo(...X(p)) : x.moveTo(...X(p)))); x.closePath(); } x.fillStyle = 'rgba(150,150,150,.16)'; x.fill('evenodd'); x.lineWidth = 2; x.strokeStyle = s.color; x.stroke(); const [x0, y1] = X([f[0], f[1]]), [x1, y0] = X([f[2], f[3]]), T = { dempet: s.color, tekst: s.color, bak: s.backgroundColor, mono: () => mono(20) }; const m = v => `${(v * 1000).toFixed(v < .01 ? 1 : 0).replace('.', ',')}`; mallinje(x, T, x0, y1 + 34, x1, y1 + 34, m(f[2] - f[0])); mallinje(x, T, x1 + 34, y1, x1 + 34, y0, m(f[3] - f[1])); }
  // Små bilder lages ett om gangen når det er tid, og huskes
  mini(c, lag, { ramme, sone, id } = {}) { const M = (this._mini ||= new Map()), lys = this.o.tema === 'lys', key = id + lys; (this._mkø ||= []).push(() => { if (!c.isConnected) return; let b = M.get(key); if (!b) { b = document.createElement('canvas'); b.width = c.width; b.height = c.height; mini(b, lag(), { ramme, sone, lys }); M.set(key, b); } c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); }); if (!this._mt) { const gå = () => { const t = performance.now(); while (this._mkø.length && performance.now() - t < 14) { try { this._mkø.shift()(); } catch (e) { console.warn(e?.message || e); } } this._mt = this._mkø.length ? setTimeout(gå, 0) : null; }; this._mt = setTimeout(gå, 0); } }
  miniOppdrag(c, o) { this.mini(c, () => this.M.bygg(o), { id: 'o:' + o.id, ramme: (() => { try { const r = this.M.ramme(o), B = o.scene.bredde; return [Math.max(-B / 2, r[0]), Math.max(r[1], r[3] - B), Math.min(B / 2, r[2]), r[3]]; } catch { return null; } })() }); }

  // ---------- pekeren ----------
  _pekere() {
    const c = this.over, P = new Map(); let klyp = null, pan = null, sisteTrykk = null; const pk = e => { const b = c.getBoundingClientRect(), sx = e.clientX - b.left, sy = e.clientY - b.top, [x, y] = this.verden(sx, sy); return { x, y, sx, sy, alt: e.altKey, shift: e.shiftKey, beroring: e.pointerType === 'touch' }; };
    c.addEventListener('pointerdown', e => {
      this.ui._sprettLukk(); if (!this._trykket) { this._trykket = true; } this.lyd.start(); if (document.activeElement !== c) { document.activeElement?.blur?.(); c.focus({ preventScroll: true }); } const p = pk(e); try { c.setPointerCapture(e.pointerId); } catch { /* borte alt */ } P.set(e.pointerId, p); this.rordBilde(); if (this.film) this.film = null;
      if (P.size === 2) { if (this.modus === 'gar') this.S.w.release(); this.v.avbryt(); pan = null; const [a, b] = [...P.values()]; klyp = { d: Math.hypot(a.sx - b.sx, a.sy - b.sy), x: (a.sx + b.sx) / 2, y: (a.sy + b.sy) / 2 }; return; } if (P.size > 2) return;
      if (e.button === 1 || e.button === 2 || this._rom) { pan = p; this._romBrukt = true; c.classList.add('panorerer'); e.preventDefault(); return; } if (e.button) return;
      const naa = performance.now(); if (sisteTrykk && naa - sisteTrykk.t < 300 && Math.hypot(p.sx - sisteTrykk.sx, p.sy - sisteTrykk.sy) < 14 && this.verktoy === 'hand' && !this.S.w.pick(p.x, p.y)) { sisteTrykk = null; if (this.side !== 'aapning') this.tilpass(); return; } sisteTrykk = { t: naa, sx: p.sx, sy: p.sy };
      const r = this.v.ned(p); if (r === false && this.side !== 'aapning') { pan = p; c.classList.add('panorerer'); } document.body.classList.add('tegner');
    });
    c.addEventListener('pointermove', e => {
      const p = pk(e); this.rordBilde(); if (!P.has(e.pointerId)) { if (e.pointerType !== 'touch') { this.v.sveve(p); this._peker(p); } return; } const f = P.get(e.pointerId); P.set(e.pointerId, p); if (klyp && P.size >= 2) { const [a, b] = [...P.values()], d = Math.hypot(a.sx - b.sx, a.sy - b.sy), x = (a.sx + b.sx) / 2, y = (a.sy + b.sy) / 2; if (this.side !== 'aapning') { this.panorer(x - klyp.x, y - klyp.y); if (klyp.d > 10 && d > 10) this.zoom(d / klyp.d, x, y); } klyp = { d, x, y }; return; }
      if (pan) { this.panorer(p.sx - f.sx, p.sy - f.sy); return; } if (klyp) return; const L = this.verktoy === 'frihand' || this.verktoy === 'visk' ? e.getCoalescedEvents?.() : null; if (L?.length > 1) for (const q of L) this.v.flytt(pk(q)); else this.v.flytt(p);
    });
    const opp = (e, av) => { if (!P.has(e.pointerId)) return; const p = pk(e); P.delete(e.pointerId); this.rordBilde(); c.classList.remove('panorerer'); if (!P.size) document.body.classList.remove('tegner'); if (klyp) { if (P.size < 2) klyp = P.size ? { d: 0 } : null; if (!P.size) klyp = null; return; } if (pan) { pan = null; return; } av ? this.v.avbryt() : this.v.opp(p); if (!P.size) this.ui._valg(); };
    c.addEventListener('pointerup', e => opp(e)); c.addEventListener('pointercancel', e => opp(e, true)); c.addEventListener('pointerleave', () => { if (!P.size) { this.v.borte(); this.rordBilde(); } }); c.addEventListener('contextmenu', e => e.preventDefault()); c.addEventListener('dblclick', e => e.preventDefault());
    c.addEventListener('wheel', e => { e.preventDefault(); if (this.side === 'aapning') return; const p = pk(e), d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY || e.deltaX; if (harBredde(this.verktoy) && (P.size || e.shiftKey) && !e.ctrlKey) { this.settBredde(this.verktoy, this.bredde(this.verktoy) * Math.exp(-(d || e.deltaX) * .0016)); return; } this.zoom(Math.exp(-d * (e.ctrlKey ? .009 : .0015)), p.sx, p.sy); }, { passive: false }); for (const n of ['touchstart', 'touchmove', 'gesturestart']) c.addEventListener(n, e => e.preventDefault(), { passive: false });
    addEventListener('pointerdown', e => { if (this.ui.sprettet && !this.ui.sprettet.contains(e.target) && !this.ui.sprettVed?.contains(e.target)) this.ui._sprettLukk(); if (!this._trykket) { this._trykket = true; this.lyd.start(); } }, true); addEventListener('blur', () => { this._rom = false; }); document.addEventListener('visibilitychange', () => { this._sist = performance.now(); if (document.hidden) { this.S.w.release(); this.v.avbryt(); } this.rordBilde(); });
  }
  _peker(p) { const v = this.verktoy, c = this.over; let k = ''; if (v === 'hand') { const w = this.S.w, t = w.pick(p.x, p.y); k = t && (this.modus === 'gar' ? t.dyn && t.type !== 'presse' : !t.laast) ? 'grab' : 'default'; } else k = v === 'visk' || v === 'hull' || v === 'frihand' || gruppeFor(v).id === 'last' ? 'none' : 'crosshair'; if (c.style.cursor !== k) c.style.cursor = k; }

  // ---------- tastaturet ----------
  _taster() {
    const skriver = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox'; addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => /^image\//.test(f.type)); if (f && !skriver(e)) { e.preventDefault(); this.foto(f); } }); addEventListener('dragover', e => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); }); addEventListener('drop', e => { const f = [...(e.dataTransfer?.files || [])].find(f => /^image\//.test(f.type)); if (f) { e.preventDefault(); this.foto(f); } });
    addEventListener('keydown', e => {
      if (skriver(e)) { if (e.key === 'Escape') { e.target.blur(); this.ui.lukk(); } return; } const k = e.key, ctrl = e.ctrlKey || e.metaKey, ui = this.ui; this.rordBilde(); if (k === 'Escape') { if (ui.lukk()) return; this.v.avbryt(); if (this.valgt) this.velg(null); else if (this.snitt) { this.snitt = null; } else ui.visKort(null); return; } if (ui.opptatt || this.side === 'aapning') return;
      if (ctrl) { const l = k.toLowerCase(); if (l === 'z') { e.shiftKey ? this.gjorom() : this.angre(); e.preventDefault(); } else if (l === 'y') { this.gjorom(); e.preventDefault(); } else if (l === 'd') { this.kopierValgt(); e.preventDefault(); } else if (l === 's') { ui.visByggverk(); e.preventDefault(); } return; }
      if (k === ' ') { if (e.target.tagName === 'BUTTON' && e.target.id !== 'slipp' && e.target.matches(':focus-visible')) return; e.preventDefault(); if (!e.repeat) { this._rom = true; this._romBrukt = false; } return; } if (e.repeat && !/^\[|\]|Arrow/.test(k)) return; const n = +k; if (n >= 1 && n <= 6) return this.velgGruppe(GRUPPER[n - 1].id); const v = this.verktoy, l = k.toLowerCase();
      if (l === 'r') this.spol(); else if (l === 'f') this.sakteFilm(); else if (k === '0') this.tilpass(); else if (k === '+' || k === '=') this.zoom(1.2); else if (k === '-') this.zoom(1 / 1.2); else if ((k === '[' || k === ']') && harBredde(v)) this.settBredde(v, this.bredde(v) * (k === ']' ? 1.12 : 1 / 1.12)); else if (k === 'Delete' || k === 'Backspace') this.slettValgt(); else if (l === 'q') this.dreiValgt(1); else if (l === 'e') this.dreiValgt(-1); else if (k === '?') ui.visInnst();
      else if (/^Arrow/.test(k) && this.valgt && this.modus !== 'gar') { const s = this.rute(), T = this.valgteTing(); if (T.length) this.flyttTing([...this.S.sammen(T[0])], (k === 'ArrowRight') * s - (k === 'ArrowLeft') * s, (k === 'ArrowUp') * s - (k === 'ArrowDown') * s, 0, [0, 0]); e.preventDefault(); }
    }); addEventListener('keyup', e => { if (e.key === ' ' && this._rom) { this._rom = false; e.preventDefault(); if (!this._romBrukt && !this.ui.opptatt) this.slippEllerPause(); } });
  }
}
const ramme2 = s => G.rect((s[0] + s[2]) / 2, (s[1] + s[3]) / 2, s[2] - s[0], s[3] - s[1]), idag = () => { const d = new Date(), t = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${t(d.getMonth() + 1)}-${t(d.getDate())}`; };
const blandet = (a, b, t) => { const q = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = q(a), B = q(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join()})`; };

export const app = globalThis.app = new App(); app.start().catch(e => { console.error(e); const p = $('oppfordring'); if (p) p.textContent = 'Noe gikk galt under oppstarten. Last siden på nytt.'; });
