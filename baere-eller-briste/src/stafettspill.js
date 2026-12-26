// Stafetten i appen: bygg din meter, send maskinen videre, la maskinen selv bygge en, og se hele fra start til slutt.
import { oppdrag, inngang, START, MAKSDELER, festepunkter, finn, ut } from './stafett.js';
import { tall } from './tall.js';

const nyId = () => (Math.random() * 2 ** 31) | 0, ms = v => `${tall(v, 2)}\u00a0m/s`;
export class Stafett {
  constructor(app, d = {}) { this.app = app; this.fraVenn = !!d.fraVenn; this.id = d.id || nyId(); this.deler = d.deler || []; this.vis_ = null; }
  get inn() { const s = this.deler.at(-1); return s ? inngang(s.ut) : START; }
  get nr() { return this.deler.length + 1; }
  get sek() { return this.deler.reduce((s, d) => s + (d.ut?.sek || 0), 0); }
  data() { return { id: this.id, deler: this.deler.map(({ _sti, ...d }) => d) }; }
  lagre() { const { app } = this; app.trygt(() => app.L.sett('stafett', this.data())); }
  // Din tur
  bygg(egne = null) { const { app } = this; if (this.deler.length >= MAKSDELER) { app.ui.si('Maskinen er full. Seksti meter er nok.', 5000); return; } this.vis_ = null; app.ui.lukk(); app.startOppdrag(oppdrag(this.inn, this.nr), { fra: 'stafett', tom: true, ...(egne && { egne }) }); if (this.nr === 1 && !egne) app.ui.si('Tegn en vei for kula. Det du tegner, skrus fast i veggen av seg selv.', 7000); }
  // Kula kom ut. s er det den hadde med seg
  ferdig(R) {
    const { app } = this, u = R.mal[0].ute; if (this.vis_) { this._videre(); return; } const M = this.maskinen, e = app.egneTing(); this.maskinen = null; if (!M) this.fraVenn = false; this.deler.push({ navn: M ? 'Maskinen' : app.innst.navn || 'Du', ...(M && { knep: M.knep }), inn: this.inn, ut: u, ting: e.ting, ledd: e.ledd }); this.lagre(); app.lyd.klikk('klar'); if (!app.ro) app._feire(); app.ui.visStafett(this, u, !!M);
  }
  angreSist() { const d = this.deler.pop(); this.lagre(); if (d) this.bygg({ ting: d.ting, ledd: d.ledd }); }
  // Maskinen prøver knep etter knep i bakgrunnen, og bygger det første som virker
  async maskin() {
    const { app } = this; if (this._leter || this.deler.length >= MAKSDELER) return; this._leter = true; if (app.modus === 'gar') app.modus = 'pause'; app.ui.visSlutt(null); app.ui.visKort({ slag: 'info', id: 'leter', tekst: 'Maskinen tenker ut en meter …' }); const g = finn(this.inn, this.id + this.nr * 7919, this.deler.map(d => d.knep).filter(Boolean)); let svar = null;
    try { for (let t0 = performance.now(); ;) { const { done, value } = g.next(); if (done) { svar = value; break; } if (performance.now() - t0 > 45) { await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); if (app.stafett !== this) return; } } } catch (e) { console.warn(e?.message || e); } finally { this._leter = false; } if (app.stafett !== this) return;
    if (!svar) { app.ui.visKort({ slag: 'info', tekst: 'Maskinen fant ikke på noe her. Kula har for lite fart igjen, så denne må du ta.', tid: 8000 }); this.bygg(); return; } this.bygg({ ting: svar.ting, ledd: svar.ledd.map(l => ({ ...l, i: undefined, ting: undefined, ai: svar.ting[l.i].id, bi: 0 })) }); this.maskinen = svar; app.ui.visKort({ slag: 'info', tittel: `${svar.navn}.`, tekst: 'Den bygde maskinen.', tid: 4000 }); const S = app.S; setTimeout(() => { if (app.S === S && app.modus === 'bygger' && app.stafett === this) app.slipp(); }, 1100);
  }
  // Det gikk ikke: en meter fra maskinen eller i avspillingen skal likevel videre
  stoppet() { if (this.vis_) { this._videre(); return true; } if (this.maskinen) { const M = this.maskinen, e = this.app.egneTing(); this.maskinen = null; this.deler.push({ navn: 'Maskinen', knep: M.knep, inn: this.inn, ut: M.ut, ting: e.ting, ledd: e.ledd }); this.lagre(); this.app.ui.visStafett(this, M.ut, true); return true; } return false; }

  // Meterne ved siden av, så maskinen henger sammen når kameraet går videre. Tegnes som strek, for bare den ene er i gang
  naboer(x, sk, k, T, paaLys) {
    const V = this.vis_, i0 = V ? V.i : this.app.oppdrag?.ferdig ? this.deler.length - 1 : this.maskinen ? this.deler.length : this.deler.length, B = this.app.view.w; if (i0 < 0) return; x.save(); x.lineJoin = 'round'; x.font = '600 12px "Schibsted Grotesk", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const j of [-3, -2, -1, 0, 1, 2, 3]) {
      const d = this.deler[i0 + j], [X, Y] = sk(j, 0); if (!d || X + k * .5 < 0 || X - k * .5 > B) continue; x.globalAlpha = V ? 1 : .55; x.fillStyle = T.dempet; if (V || j) x.fillText(`${i0 + j + 1}  ${d.navn}`, X, Y + .05 * k); if (!j) continue;
      if (!d._sti) { const P = d._sti = { lys: new Path2D(), tre: new Path2D(), bolt: new Path2D() }; for (const t of d.ting || []) { if (!t.flate) continue; const c = Math.cos(t.a || 0), z = Math.sin(t.a || 0), V = q => (t.lokal ? [(t.x || 0) + q[0] * c - q[1] * z, (t.y || 0) + q[0] * z + q[1] * c] : q); const p = t.mat === 'gran' || t.mat === 'spagetti' || t.mat === 'staal' ? P.tre : P.lys; for (const r of t.flate) { r.forEach((q, n) => (n ? p.lineTo(...V(q)) : p.moveTo(...V(q)))); p.closePath(); } } for (const l of d.ledd || []) if (l.type === 'bolt' && !l.lite) { P.bolt.moveTo(l.x + .009, l.y); P.bolt.arc(l.x, l.y, .009, 0, 7); } Object.defineProperty(d, '_sti', { value: P, enumerable: false }); }
      x.save(); x.beginPath(); x.rect(X - .5 * k, 0, k, 9999); x.clip(); x.translate(X, Y); x.scale(k, -k); x.lineWidth = 1.3 / k; x.fillStyle = paaLys ? 'rgb(120 118 112 / .5)' : '#2b2d2f'; x.fillRect(-.5, -.1, 1, .1); if (Math.abs(d.inn.vy) <= .37) x.fillRect(-.5, d.inn.y - .0314, .108, .016); x.strokeStyle = T.svak; x.beginPath(); x.moveTo(-.5, 0); x.lineTo(.5, 0); x.stroke(); x.fillStyle = paaLys ? 'rgb(90 130 150 / .16)' : 'rgb(190 215 230 / .09)'; x.strokeStyle = paaLys ? 'rgb(40 60 75 / .7)' : 'rgb(215 228 236 / .62)'; x.fill(d._sti.lys, 'evenodd'); x.stroke(d._sti.lys); x.fillStyle = 'rgb(168 124 78 / .5)'; x.strokeStyle = 'rgb(205 165 118 / .75)'; x.fill(d._sti.tre, 'evenodd'); x.stroke(d._sti.tre); x.fillStyle = T.messing || T.na; x.fill(d._sti.bolt); x.restore();
    } x.restore();
  }
  // ---------- se hele ----------
  vis(fra = 0) { if (!this.deler.length) return; this.vis_ = { i: fra - 1 }; this.maskinen = null; this.app.ui.lukk(); this.app.ui.visSlutt(null); document.body.classList.add('stafettvis'); this._videre(false); }
  _videre(skyv = true) {
    const { app } = this, V = this.vis_; if (!V) return; const i = ++V.i, d = this.deler[i]; if (!d) { this.visSlutt(); return; } const bilde = skyv && !app.ro ? app.kopiAvBildet() : null; app.startOppdrag(oppdrag(d.inn, i + 1), { fra: 'stafett', tom: true, egne: { ting: d.ting, ledd: d.ledd } }); app.tilpass(true); app.ui.visStafettstripe(this, i); if (bilde) app.skyvInn(bilde, app.view.k); const S = app.S; setTimeout(() => { if (app.S === S && this.vis_ === V && app.modus === 'bygger') app.slipp(); }, i ? 30 : 500);
  }
  visSlutt() { const V = this.vis_; this.vis_ = null; document.body.classList.remove('stafettvis'); this.app.ui.visStafettstripe(null); if (V) this.app.ui.visStafett(this, this.deler.at(-1)?.ut, true, true); }
  av() { this.vis_ = null; this.maskinen = null; document.body.classList.remove('stafettvis'); this.app.ui.visStafettstripe(null); }

  // ---------- hele maskinen på ett bilde ----------
  // Hver meter for seg, med kula midtveis og veien den tok. Gir { w, sti }
  _kjoert(d, i) {
    const o = oppdrag(d.inn, i + 1), w = this.app.M.bygg(o, { ting: d.ting, ledd: d.ledd }), q = { m: o.mal[0] }, sti = []; w.budsjett = 1e9; let w2 = null; for (let n = 0; n < 900; n++) { const r = ut(q, n / 60, w), t = w.ting.find(t => t.merke === 'stafett'); if (!t || r.ute) { sti.push([.5, d.ut.y]); break; } if (!r.venter && n % 2 === 0) sti.push([t.x, t.y]); if (!w2 && t.x > -.04) { w2 = { ting: w.ting.map(t => Object.assign(Object.create(Object.getPrototypeOf(t)), t, t.s && { s: Float32Array.from(t.s), u: Float32Array.from(t.u) })), ledd: w.ledd.map(l => ({ ...l })), styrke: Math.max(0, ...w.ting.map(t => (t.maks || 0) * (t.mat?.orden || 0))) }; } w.step(1 / 60); w.drain(); }
    return { w: w2 ? Object.assign(Object.create(w), { ting: w2.ting, ledd: w2.ledd }) : w, sti, styrke: w2?.styrke || 0 };
  }
  async bilde({ bredde = 460, tema = null } = {}) {
    const { app } = this, D = this.deler, lys = (tema || (app.lysbord > .5 ? 'lys' : 'mork')) === 'lys', kol = D.length <= 3 ? D.length : D.length <= 8 ? Math.ceil(D.length / 2) : 5, rad = Math.ceil(D.length / kol), s = 2, B = bredde, H = Math.round(B * .74), topp = 84, bunn = 46, c = document.createElement('canvas'); c.width = B * kol * s; c.height = (topp + H * rad + bunn) * s; const x = c.getContext('2d'), T = lys ? { bak: '#faf7f0', tekst: '#1b1813', dempet: 'rgba(40,33,22,.66)', na: '#a35d00' } : { bak: '#0f0d0b', tekst: '#f3ecdf', dempet: 'rgba(243,236,223,.62)', na: '#ffb21a' }; x.fillStyle = T.bak; x.fillRect(0, 0, c.width, c.height); this._bilder ||= new WeakMap();
    for (let i = 0; i < D.length; i++) {
      let q = this._bilder.get(D[i]); if (!q) { q = this._kjoert(D[i], i); this._bilder.set(D[i], q); await new Promise(r => setTimeout(r, 0)); } const k = B, V = { w: B, h: H, dpr: s, k, cx: 0, cy: H / 2 / k - .105 }, X = (i % kol) * B, Y = topp + (i / kol | 0) * H, o = { ...app._o(), tema: lys ? 'lys' : 'mork', filter: lys ? 1 : 0, natrium: 0, ro: true, visning: 'lys', kraftlinjer: false, byggelys: .5, styrke: Math.min(20, Math.max(1, 1.6 / (q.styrke || 1))) };
      app.r.draw(q.w, V, o); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(app.c, 0, 0, B * s, H * s, X * s, Y * s, B * s, H * s); x.setTransform(s, 0, 0, s, X * s, Y * s); x.save(); x.beginPath(); x.rect(0, 0, B, H); x.clip(); x.strokeStyle = T.na; x.lineWidth = 1.6; x.lineCap = 'round'; x.setLineDash([.1, 5]); x.beginPath(); q.sti.forEach(([a, b], j) => { const u = B / 2 + (a - V.cx) * k, v = H / 2 - (b - V.cy) * k; j ? x.lineTo(u, v) : x.moveTo(u, v); }); x.stroke(); x.restore();
      x.font = '700 14px "Schibsted Grotesk", sans-serif'; x.fillStyle = T.tekst; x.textBaseline = 'alphabetic'; x.fillText(`${i + 1}`, 18, 26); x.fillStyle = T.dempet; x.font = '500 14px "Schibsted Grotesk", sans-serif'; x.fillText(D[i].navn, 18 + 10 * String(i + 1).length + 6, 26);
    }
    x.setTransform(s, 0, 0, s, 0, 0); x.fillStyle = T.tekst; x.font = '800 34px "Schibsted Grotesk", sans-serif'; x.fillText(`${D.length} meter`, 18, 54); const b = x.measureText(`${D.length} meter`).width; x.fillStyle = T.dempet; x.font = '500 14px "Schibsted Grotesk", sans-serif'; if (B * kol > 420) x.fillText(`Kula brukte ${tall(this.sek, 2)} sekunder fra start til slutt.`, 18 + b + 16, 53); x.font = '800 15px "Schibsted Grotesk", sans-serif'; x.fillStyle = T.tekst; x.fillText('Bære eller briste', 18, topp + H * rad + 28); app.rordBilde(400); return c;
  }
  async lagreBilde() { const { app } = this, c = await app.trygt(() => this.bilde()); if (!c) return; const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)), ok = b && await app.lastNed(b, `stafett-${this.deler.length}-meter.jpg`); app.ui.si(ok ? 'Bildet er lagret.' : 'Bildet ble ikke lagret.', 3500); }

  async kode() { const m = await import('./share.js'); return this.app.trygt(() => m.tilKode({ stafett: { ...this.data(), deler: this.data().deler.map(d => (d.navn === 'Du' ? { ...d, navn: 'En venn' } : d)) } })); }
  tekst(u) { return u ? `Kula kom ut i ${ms(Math.hypot(u.vx, u.vy))}, ${Math.round(u.y * 100)} cm over bordet.` : ''; }
}
// Det du tegner i stafetten, sitter fast i veggen til det får en bolt, et tau eller en motor
export function skruFast(S, ting) { for (const t of ting) if (t.type === 'del' && S.w.ting.includes(t) && !S.w.ledd.some(l => l.a === t || l.b === t)) for (const [x, y] of festepunkter(S.w.verdensflate(t))) S.ledd({ type: 'feste', lite: 1, x, y, ting: [t] }); }
export function losne(S, p) { for (const t of S.w.ting.filter(t => t.type === 'del' && !t.laast && S.w._b(t, ...p))) { const L = S.w.ledd.filter(l => l.a === t || l.b === t); if (L.length && L.every(l => l.type === 'feste' && l.lite && !l.b)) for (const l of L) S.fjern(l); } }
