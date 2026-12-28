// Tverrsnittet på skjermen: enden av en bjelke som du tegner selv, og resten av bjelken bakover i rommet. Alt som regnes, ligger i tverrsnitt.js.
// Skjermen regner i millimeter. Bjelken tegnes som mange skiver bak hverandre, så den kan bøyes uten at det trengs noen 3D-motor.
import * as T from './tverrsnitt.js';
import { MATERIALER, STOFFER, METALLER } from './materials.js';
import { skala } from './optics.js';
import { h } from './ui.js';
import { ikon } from './ikoner.js';
import { tall } from './tall.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), NB = '\u00a0', fyll = (e, ...b) => { e.replaceChildren(...b.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return e; }, ik = n => { const e = document.createElement('span'); e.className = 'ikon'; e.innerHTML = ikon(n, 16); return e; };
const kort = (v, n = 3) => { const s = tall(v, n); return s.includes(',') ? s.replace(/,?0+$/, '') : s; }, mm = v => `${kort(v)}${NB}mm`, tusen = v => { const s = String(Math.round(+v.toPrecision(4))); return s.length < 5 ? s : s.replace(/\B(?=(\d{3})+$)/g, NB); }, css = (c, a = 1) => `rgb(${c.map(v => Math.round(klem(v, 0, 1) * 255)).join(' ')}${a < 1 ? ` / ${a}` : ''})`;
const ARK = [[60, 1], [120, 2.5], [200, 5], [300, 5], [600, 10]], moment = M => (Math.abs(M) >= 1e6 ? `${kort(M / 1e6)}${NB}kNm` : Math.abs(M) >= 1e3 ? `${kort(M / 1e3)}${NB}Nm` : `${kort(M)}${NB}Nmm`), liggende = () => innerHeight <= 480 && innerWidth >= 560;
const FORST = { R: [[1, -50, 0, 50, 12], [1, -4, 12, 4, 148], [1, -50, 148, 50, 160]], mal: 'i', v: { b: 100, tf: 12, h: 160, tw: 8 } }, FIRKANT = () => ({ R: [[1, -30, 0, 30, 60]] });
// «4,2 kNm», «300 Nm» eller bare «4,2» (kNm) → Nmm
const lesM = s => { const m = String(s).replace(/\s/g, '').replace(',', '.').match(/^([\d.]+)(knm|nm|nmm)?$/i), v = m ? parseFloat(m[1]) * { knm: 1e6, nm: 1e3, nmm: 1 }[(m[2] || 'knm').toLowerCase()] : NaN; return v >= 0 && v < 1e13 ? v : null; };

export class Tverrsnitt {
  constructor(app, d = null, { M = 0, mat = null, tekst = '' } = {}) {
    const l = app.innst?.snitt || {}; Object.assign(this, { app, bane: true, snitt: true, mat: MATERIALER[mat] ? mat : MATERIALER[l.mat] ? l.mat : 'akryl', notat: tekst, d: T.vask(d) || T.vask(l.d) || T.vask(FORST), hand: 'legg', likt: l.likt !== 0, laast: !!M || !!l.laast, spor: [], fram: [], over: null, drar: null, p: null, utf: false, best: l.best || 0, tegnet: !!l.tegnet, M: M || (l.M > 0 ? l.M : 0), tb: 0, apen: false }); this.regn(); if (!this.M || (d && !M)) this.nyM(); this.sett(this.d, { stille: true });
  }
  regn() { this.r = T.regn(this.d); const r = this.r; this.ark = this.utf ? ARK[1] : ARK.find(a => a[0] >= Math.max(r.tom ? 0 : r.topp, r.tom ? 0 : 2 * Math.max(-r.x0, r.x1)) - 1e-9) || [Math.ceil(Math.max(r.topp, 2 * r.x1, -2 * r.x0) / 500) * 500, 20]; if (this.minst > this.ark[0]) this.ark = ARK.find(a => a[0] === this.minst); }
  get m() { return MATERIALER[this.mat]; } get tak() { const { m } = this; return (m.fy || m.ft) / 1e6; } // MPa, det fargene måles mot
  get st() { return T.styrke(this.r, this.Mv, this.m); }
  get bruk() { const { r } = this; return r.tom ? 0 : this.st.bruk; }
  // Momentet som vises: i en oppgave er bjelken rett og mørk til du har regnet riktig
  get Mv() { return this.ov ? this.M * this.ov.t : this.M; }
  // Et moment som bruker 60 % av det bjelken tåler
  nyM() { const { r } = this; if (r.tom) return; const k = this.st.kap; this.M = +(.6 * k).toPrecision(2); this.Mm = 1.4 * k; }
  _maks() { const k = this.r.tom ? 1 : this.st.kap; if (!this.Mm || this.Mm < 1.05 * k || this.Mm > 9 * k || this.M > this.Mm) this.Mm = Math.max(1.4 * k, this.M); return this.Mm; }

  // ---------- endre ----------
  lagre() { clearTimeout(this._lt); this._lt = setTimeout(() => this._skriv(), 400); }
  _skriv() { clearTimeout(this._lt); const l = this.app.innst?.snitt || {}; this.app.settInnst({ snitt: { d: this.utf ? l.d : this.d, mat: this.mat, M: this.utf ? l.M : this.M, best: this.best, likt: this.likt ? 1 : 0, ...(this.tegnet && { tegnet: 1 }), ...((this.utf || this.ov ? l.laast : this.laast) && { laast: 1 }) } }); }
  husk() { this.spor.push(this.d); this.fram = []; if (this.spor.length > 80) this.spor.shift(); }
  sett(d, { stille = false, nyM = false } = {}) { const a0 = this.ark?.[0]; this.d = d; if (!stille) this.notat = ''; this.regn(); if (nyM || this.utf || (!this.laast && !this.r.tom && !(this.bruk > .02 && this.bruk < 1.5))) this.nyM(); if (stille) return; this._dom(); this.lagre(); this.panel(); if (this.ark[0] !== a0) this.ramm(); this.app.rordBilde(400); }
  angre() { if (this.ov) return; const d = this.spor.pop(); if (!d) { this.app.ui.si('Det er ikke noe mer å angre.'); return; } this.fram.push(this.d); this.sett(d); this.app.lyd.klikk('angre'); }
  gjorom() { const d = this.fram.pop(); if (!d) return; this.spor.push(this.d); this.sett(d); }
  velgMal(id) { this._forrige(); this.husk(); this.minst = 0; this.sett(T.fraMal(id, T.standard(id)), { nyM: !this.laast }); this.app.lyd.klikk('sett'); }
  tom() { this.husk(); this.minst = this.ark[0]; this.sett({ R: [] }); }
  // Det du hadde rett før, til å sammenligne med når momentet er det samme
  _forrige() { const { r, d } = this; this.foer = r.tom || r.biter > 1 ? null : { M: this.M, bruk: this.bruk, navn: `${d.mal ? `${{ rekt: 'firkanten', boks: 'det hule' }[d.mal] || `${T.mal(d.mal).navn}-snittet`}${d.snudd ? ' på hodet' : ''}` : 'snittet ditt'} i ${this.m.navn.replace(/^./, c => c.toLowerCase())}` }; }
  snu() { this._forrige(); this.husk(); this.sett(T.snu(this.d)); this.app.lyd.klikk('sett'); }
  settM(M) { this.laast = true; this.foer = null; this.M = M; this._tall(); this.lagre(); this.app.rordBilde(200); }
  settMat(id) { const u = this.bruk; this._forrige(); this.mat = id; if (!this.laast && !this.r.tom) this.M = +(u * this.st.kap).toPrecision(3); this.Mm = 0; this.panel(); this.lagre(); this.app.rordBilde(300); }

  // ---------- utfordringen ----------
  utfordring(paa = true) { this.hjem ||= null; if (paa) { this.hjem = { d: this.d, M: this.M, spor: this.spor }; this.utf = true; this.minst = 0; this.spor = []; this.fram = []; this.vunnet = 0; this.sett(FIRKANT(), { nyM: true }); } else { const H = this.hjem; this.utf = false; this.spor = H?.spor || []; this.fram = []; this.M = H?.M || this.M; this.Mm = 0; this.sett(H?.d || FORST); } this.ramm(); }
  // ---------- øving ----------
  oving(paa = true) {
    if (paa) { if (!this.ov) this.hjem = { d: this.d, M: this.M, mat: this.mat, spor: this.spor }; const o = T.oppgave(Math.floor(Math.random() * 1e9)); this.ov = { ...o, ok: {}, sv: {}, bom: false, vist: false, t: 0 }; this.minst = 0; this.spor = []; this.fram = []; this.d = o.d; this.regn(); this.mat = o.mat; this.M = o.M; this.Mm = 0; }
    else { const H = this.hjem; this.ov = null; this.d = H?.d || T.vask(FORST); this.mat = H?.mat || this.mat; this.regn(); this.M = H?.M || this.M; this.Mm = 0; this.spor = H?.spor || []; this.fram = []; this.lagre(); } this.apen = false; if (this.el) this.el.det.open = false; this.panel(); this.ramm(); if (this.app.ui.hengB) this.app.ui.hengB.scrollTop = 0; /* oppgaven står øverst */
  }
  // «Sjekk»: alle feltene du har skrevet i, på én gang
  sjekk() {
    const o = this.ov, e = this.el, F = e.ovSp.filter(s => !o.ok[s.q.id]), S = F.filter(s => s.f.value.trim()); for (const s of S) if (s.f.value !== o.sv[s.q.id]?.tekst) this._svar(s.q, s.f.value); const n = e.ovSp.find(s => !o.ok[s.q.id]); if (!S.length && n) { n.p.hidden = false; n.p.textContent = 'Skriv svaret ditt her først.'; } if (n) { n.f.focus({ preventScroll: true }); n.b.scrollIntoView({ block: 'nearest' }); }
  }
  _ovKnapper() {
    const o = this.ov, e = this.el, ferdig = o.vist || o.S.every(q => o.ok[q.id]); if (e.knFor === o && e.knF === ferdig && e.kn.contains(e.knA)) return; e.knFor = o; e.knF = ferdig; e.knA = h('button.vanlig', { onclick: () => this.oving(false) }, 'Avslutt');
    fyll(e.kn, e.knA, ferdig ? h('button.hoved', { onclick: () => this.oving() }, 'Ny oppgave') : [h('button.vanlig', { onclick: () => { o.vist = true; e.det.hidden = false; e.det.open = true; this._steg(); this._ovKnapper(); e.det.scrollIntoView({ block: 'nearest' }); } }, 'Vis svaret'), h('button.hoved', { onclick: () => this.sjekk() }, 'Sjekk')]);
  }
  _svar(q, tekst) {
    const o = this.ov; if (!tekst.trim()) return; const v = T.lesSvar(tekst, q.enhet), ok = T.riktig(q, v); o.sv[q.id] = { tekst, raad: ok ? '' : v === null ? `Skriv et tall, for eksempel ${q.id === 'I' ? '«12,3 · 10^6» eller «1230 cm4»' : '«84,5»'}.` : T.tips(o, q, v) }; if (ok && !o.ok[q.id]) { o.ok[q.id] = true; const alle = o.S.every(s => o.ok[s.id]); this.app.lyd.klikk(alle ? 'stjerne' : 'klar'); if (alle && !o.vist) { const l = this.app.innst || {}; this.app.settInnst({ snittOv: (l.snittOv || 0) + 1 }); } } else if (!ok) this.app.lyd.klikk('feil');
    this._ov(); this._tall(); this.app.rordBilde(1600);
  }
  // Feltene bygges én gang per oppgave, så markøren står der den skal når et svar er skrevet
  _ov() {
    const o = this.ov, e = this.el; if (e.ovFor !== o || !e.topp.contains(e.ovSlutt)) {
      e.ovFor = o; e.ovSp = o.S.map((q, i) => { const f = h('input', { type: 'text', autocomplete: 'off', 'data-sp': q.id, value: o.sv[q.id]?.tekst || '', 'aria-label': `${q.navn} I ${q.enhet}`, placeholder: q.enhet, onkeydown: k => { k.stopPropagation(); if (k.key === 'Escape') f.blur(); if (k.key !== 'Enter') return; k.preventDefault(); this._svar(q, f.value); if (o.ok[q.id]) e.ovSp.find(s => !o.ok[s.q.id])?.f.focus(); }, onchange: () => { if (f.value !== o.sv[q.id]?.tekst) this._svar(q, f.value); } }), p = h('p', { role: 'status' }), b = h('div.snittsp', {}, h('label', {}, h('span', {}, `${'abc'[i]}) ${q.navn}`), f), p); return { q, f, p, b }; });
      fyll(e.topp, h('div.snittutf.snittov', {}, h('strong', {}, 'Regn det ut'), h('p.oppg', {}, o.tekst), ...e.ovSp.map(s => s.b), e.ovSlutt = h('p', { role: 'status' })));
    }
    for (const { q, f, p, b } of e.ovSp) { const s = o.sv[q.id], ok = !!o.ok[q.id]; f.readOnly = ok; b.className = `snittsp ${ok ? 'ok' : s?.raad ? 'galt' : ''}`; p.hidden = !s; p.textContent = ok ? 'Riktig.' : s?.raad || ''; }
    const n = this.app.innst?.snittOv || 0; e.ovSlutt.textContent = !o.S.every(q => o.ok[q.id]) ? '' : o.vist ? 'Alt riktig, med hjelp av utregningen.' : `Alt riktig. Du har løst ${n === 1 ? 'én' : n} på egen hånd.`; this._ovKnapper();
  }
  _ferdig() { const D = T.dom(this.d), d = this.d; this.utfordring(false); if (!D.ok || D.stiv < 1.005) return; this.app.ui.visKort({ slag: 'info', tekst: `Den ble ${kort(D.stiv)} ganger så stiv, med like mye stoff. ${D.stiv >= this.best - 1e-3 ? 'Det er det beste du har fått til.' : `Det beste du har fått til, er ${kort(this.best)}.`}`, tid: 12000, knapper: [['Bruk den videre', () => { this.app.ui.visKort(null); this.husk(); this.sett(d, { nyM: !this.laast }); }]] }); }
  _dom() { if (!this.utf) return; const D = this.D = T.dom(this.d); if (D.ok && D.stiv > this.best + 1e-9) this.best = +D.stiv.toFixed(3); if (D.stjerner > (this.vunnet || 0)) { this.vunnet = D.stjerner; this.app.lyd.klikk('stjerne'); } }

  // ---------- skjermen ----------
  ramme() { const S = this.ark[0]; return this.app.smal ? [-.98 * S, -.16 * S, .66 * S, 1.62 * S] : liggende() ? [-.98 * S, -.12 * S, 1.5 * S, 1.2 * S] : [-1.02 * S, -.2 * S, 1.75 * S, 1.42 * S]; }
  kanter(w, H, smal) { const e = this.app.ui.hengB; return H <= 480 && w >= 560 ? [10, 54, 310, 10] : smal ? [8, 58, 8, (e?.offsetHeight || 320) + 8] : [26, 66, 414, 26]; }
  ramm() { this.app.ramme = this.ramme(); this.app._flyttet = false; this.app.tilpass(true); this.app.rordBilde(500); }
  // Bruddet: den bakre delen faller. Metall flyter i stedet, og da bøyer den seg bare mer
  steg(dt) { const o = this.ov; if (o && o.t < 1 && o.S.every(q => o.ok[q.id])) { o.t = this.app.ro ? 1 : Math.min(1, o.t + dt / 1.1); return true; } const { lyd } = this.app, b = this.r.tom || this.r.biter > 1 ? 0 : this.bruk, br = b > 1 && !this.m.fy; if (this._drarM && !br) lyd.bilde?.({ ting: [{ bruk: Math.min(1, b) }] }, dt); // den synger strammere jo mer du bøyer den, som på bordet
    if (this.m.fy && b > 1 !== !!this._flot) { this._flot = b > 1; if (this._flot) lyd.hendelse?.({ type: 'flyt', mat: this.m }, null); } if (br && !this.tb) { lyd.hendelse?.({ type: 'brudd', mat: this.m, del: { areal: .02, t: .02 }, sti: [[0, 0], [0, .1]], grunn: { sigma: this.tak * 1e6 } }, null); this.tb = 1e-6; } if (!br) { if (this.tb) { this.tb = 0; return true; } return false; } if (this.tb >= 1) return false; this.tb = this.app.ro ? 1 : Math.min(1, this.tb + dt / .7); return true; }
  kjor() {} av() { this._skriv(); this.app.ui.hengB?.remove(); this.app.ui.hengB = null; this.el = null; document.body.classList.remove('henger', 'snitter'); }

  // ---------- hånda ----------
  _snap(x, y) { const [S, g] = this.ark, k = this.app.view.k, r = this.r, n = (v, L) => { let b = Math.round(v / g) * g, d = Math.abs(b - v); for (const q of L) if (Math.abs(q - v) * k < 9 && Math.abs(q - v) <= d + 1.5 / k) { b = q; d = Math.abs(q - v); } return b; }, X = r.tom ? [] : r.B.flatMap(b => b.seg.flat()), Y = r.tom ? [] : r.B.flatMap(b => [b.y0, b.y1]); return [klem(n(x, X), -S / 2, S / 2), klem(n(y, Y), 0, S)]; }
  _inni(x, y) { const S = this.ark[0], e = 14 / this.app.view.k; return Math.abs(x) <= S / 2 + e && y >= -e && y <= S + e; }
  ned(x, y) { if (this.ov || !this._inni(x, y)) return; this.a = this.p = this._snap(x, y); this.drar = true; this.app.rordBilde(200); }
  flytt(x, y) { this.p = this._snap(x, y); this.over = !this.ov && this._inni(x, y); this.app.rordBilde(120); }
  _nye(a, b) { const s = this.hand === 'legg' ? 1 : 0; let d = T.legg(this.d, s, a, b); if (this.likt) { const c = [-a[0], a[1]], e = [-b[0], b[1]]; d = a[0] * b[0] < 0 ? T.legg(this.d, s, [-Math.max(Math.abs(a[0]), Math.abs(b[0])), a[1]], [Math.max(Math.abs(a[0]), Math.abs(b[0])), b[1]]) : T.legg(d, s, c, e); } return d; }
  opp() { const { a, p } = this; this.a = null; this.drar = null; this.app.rordBilde(200); if (!a || !p) return 'slapp'; if (a[0] === p[0] || a[1] === p[1]) { if (a[0] !== p[0] || a[1] !== p[1]) this.app.ui.si('Dra på skrå, fra ett hjørne til det motsatte.', 3500); return 'slapp'; } const d = this._nye(a, p); if (JSON.stringify(d.R) !== JSON.stringify(this.d.R)) { this.husk(); this.tegnet = true; if (this.hand === 'legg') this.minst = this.ark[0]; this.sett(d); this.app.lyd.klikk(this.hand === 'legg' ? 'sett' : 'kutt'); } return 'slapp'; }
  avbryt() { this.a = null; this.drar = null; } treff(x, y) { return !this.ov && this._inni(x, y) ? 'ting' : null; } sveve(x, y) { this.over = !this.ov && this._inni(x, y); this.p = this.over ? this._snap(x, y) : null; this.app.rordBilde(60); }
  escape() { if (this.a) { this.avbryt(); this.app.rordBilde(100); return true; } if (this.utf) { this.utfordring(false); return true; } if (this.ov) { this.oving(false); return true; } return false; }

  // ---------- bildet ----------
  _farge(y, r, sig) { return skala(Math.abs(sig * (y - r.yT) / r.c) / this.tak, { visning: 'lys', tema: this._lys ? 'lys' : 'mork', filter: this._lys ? 1 : 0, styrke: this.m.orden > 20 ? .06 : 1 }, this.m.orden); }
  // Én skive med lys på kantene som vender opp, og skygge på dem som vender mot høyre. side = false gir selve endeflata
  _skive(r, K, k, q, side, t) {
    const lys = this._lys, B = Math.ceil(r.bredde * k * q) + 4, H = Math.ceil(r.h * k * q) + 4, c = document.createElement('canvas'); c.width = B; c.height = H; const x = c.getContext('2d'), g = document.createElement('canvas'); g.width = 1; g.height = H; const gx = g.getContext('2d'), sig = this.Mv / r.W, X = v => 2 + (v - r.x0) * k * q, Y = v => 2 + (r.topp - v) * k * q;
    for (let i = 0; i < H; i++) { const f = this._farge(klem(r.topp - (i - 1.5) / (k * q), r.bunn, r.topp), r, sig); gx.fillStyle = css(side ? f.map(v => (lys ? v * .8 : v * .62 + .02)) : f); gx.fillRect(0, i, 1, 1); }
    for (const b of r.B) for (const s of b.seg) x.drawImage(g, 0, Y(b.y1), 1, Math.max(.5, Y(b.y0) - Y(b.y1)), X(s[0]), Y(b.y1), X(s[1]) - X(s[0]), Y(b.y0) - Y(b.y1)); if (!side) return c;
    x.globalCompositeOperation = 'source-atop'; for (const [x0, y0, x1, y1] of K) { if (y0 === y1 && x1 < x0) { const f = this._farge(y0, r, sig); x.fillStyle = css(f.map(v => (lys ? v * .97 : v * .74 + .2))); x.fillRect(X(x1), Y(y0), X(x0) - X(x1), t); } else if (x0 === x1 && y1 > y0) { x.fillStyle = lys ? 'rgb(40 30 15 / .22)' : 'rgb(10 9 8 / .38)'; x.fillRect(X(x0) - t, Y(y1), t, Y(y0) - Y(y1)); if (!lys) { x.fillStyle = 'rgb(243 236 223 / .07)'; x.fillRect(X(x0) - t, Y(y1), t, Y(y0) - Y(y1)); } } } return c;
  }
  _punkt(s, V, P) { const c = 1 / (1 + V.p * s); return [V.x + (P[0] - V.x) * c, V.y + (P[1] - V.y) * c, c]; }
  // Hvor langt opp enden av bjelken er bøyd, i millimeter på skjermen. Den er overdrevet, men i riktig forhold fra snitt til snitt
  _boy() { const { r } = this; if (r.tom) return 0; const S = this.ark[0], e = this.Mv / r.W / (this.m.E / 1e6) / r.c * (8 * S) ** 2 / 2 / S, f = this.bruk > 1 && this.m.fy ? 1 + 5 * Math.min(1, this.bruk - 1) : 1; return S * .62 * Math.tanh(e * f * 9); }
  _bjelke(x, sk, k, lys) {
    const { r } = this, S = this.ark[0], { app } = this, V0 = app.view, q = Math.min(1.5, Math.max(1, devicePixelRatio || 1)), smal = app.smal, VP = smal ? [1.15 * S, 2.5 * S] : [2.9 * S, 1.5 * S], V = { x: VP[0], y: VP[1], p: smal ? .8 : .95 }, u = this._boy(), nk = JSON.stringify([this.d.R, this.Mv, this.mat, k, V0.cx, V0.cy, V0.w, V0.h, lys, smal, this.tb, this.drar || this._drarM ? 1 : 0]);
    if (this._nk !== nk) {
      this._nk = nk; const c = this.cv ||= document.createElement('canvas'); c.width = Math.ceil(V0.w * q); c.height = Math.ceil(V0.h * q); const y = c.getContext('2d'); y.setTransform(q, 0, 0, q, 0, 0); const pe = this._punkt(1, V, [0, 0]), l = Math.hypot((pe[0]) * k, pe[1] * k), n = Math.round(klem(l / (this.drar || this._drarM ? 2.4 : 1.25), 50, 420)) /* færre skiver mens du drar */, K = T.kanter(this.d.R), t = Math.max(3, 3.4 * q), s0 = this._skive(r, K, k, q, true, t), tom = document.createElement('canvas'); { tom.width = s0.width; tom.height = s0.height; const z = tom.getContext('2d'); z.drawImage(s0, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = lys ? '#f3efe5' : '#0f0e0c'; z.fillRect(0, 0, tom.width, tom.height); }
      const tb = this.tb, snitt = .3; for (let i = n; i >= 1; i--) { const s = i / n, bak = tb && s > snitt, [X, Y, f] = this._punkt(s, V, [r.x0, r.topp]), by = tb ? 0 : u * s * s, fall = bak ? -(tb ** 2) * S * (.25 + .5 * (s - snitt)) : 0, gap = bak ? .05 * S * Math.min(1, tb * 3) : 0, [a, b] = sk(X + gap * f, Y + (by + fall) * f); const D = [a - 2 * f, b - 2 * f, s0.width / q * f, s0.height / q * f]; y.drawImage(s0, ...D); if (s > .28) { y.globalAlpha = klem(((s - .28) / .68) ** 1.5, 0, 1); y.drawImage(tom, ...D); y.globalAlpha = 1; } } // den blir borte bakover: hver skive tones mot bakgrunnen
      this.ende = this._skive(r, K, k, q, false, 0); this.eq = q;
    }
    x.drawImage(this.cv, 0, 0, V0.w, V0.h);
  }
  tegn(x, sk, k, F, _f, lys) {
    this._lys = lys; const { r, d } = this, [S, g] = this.ark, mono = (t, v = 600) => { x.font = `${v} ${t}px "Martian Mono", ui-monospace, monospace`; }, st = klem(S * k * .036, 10.5, 13), lapp = (t, X, Y, f, al = 'center', s = st) => { mono(s); const b = x.measureText(t).width + 9, x0 = al === 'center' ? X - b / 2 : al === 'left' ? X - 4 : X - b + 4; x.fillStyle = F.bak; x.fillRect(x0, Y - s * .85, b, s * 1.7); x.fillStyle = f; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, X, Y + .5); };
    x.save(); x.lineJoin = 'round'; if (!r.tom) this._bjelke(x, sk, k, lys);
    // Arket du tegner på
    { const [a, b] = sk(-S / 2, S), [c, e] = sk(S / 2, 0); x.strokeStyle = F.svak; x.lineWidth = 1; x.setLineDash([2, 5]); x.strokeRect(a, b, c - a, e - b); x.setLineDash([]); if (this.over || this.drar) { x.globalAlpha = .5; x.fillStyle = F.svak; const m = Math.max(1, Math.ceil(9 / (g * k))); for (let i = 0; i <= S / g; i += m) for (let j = 0; j <= S / g; j += m) { const [u, v] = sk(-S / 2 + i * g, j * g); x.fillRect(u - .5, v - .5, 1, 1); } x.globalAlpha = 1; } }
    if (!r.tom) {
      const [X, Y] = sk(r.x0, r.topp), q = this.eq; x.drawImage(this.ende, X - 2 / q, Y - 2 / q, this.ende.width / q, this.ende.height / q); x.beginPath(); for (const [a, b, c, e] of T.kanter(d.R)) { x.moveTo(...sk(a, b)); x.lineTo(...sk(c, e)); } x.strokeStyle = lys ? 'rgb(40 33 22 / .8)' : 'rgb(243 236 223 / .85)'; x.lineWidth = 1.4; x.stroke(); this._diagram(x, sk, k, F, lapp, st);
    }
    if (this.a && this.p) { const { a, p } = this, R = [[a, p], ...(this.likt && a[0] * p[0] >= 0 ? [[[-a[0], a[1]], [-p[0], p[1]]]] : [])], m = this.likt && a[0] * p[0] < 0 ? Math.max(Math.abs(a[0]), Math.abs(p[0])) : 0; for (const [i, j] of m ? [[[-m, a[1]], [m, p[1]]]] : R) { const [u, v] = sk(Math.min(i[0], j[0]), Math.max(i[1], j[1])), [w, z] = sk(Math.max(i[0], j[0]), Math.min(i[1], j[1])); x.fillStyle = this.hand === 'legg' ? F.messingsvak : F.bruddsvak; x.strokeStyle = this.hand === 'legg' ? F.na : F.brudd; x.lineWidth = 1.8; x.fillRect(u, v, w - u, z - v); x.strokeRect(u, v, w - u, z - v); } const [u, v] = sk((m ? 0 : (a[0] + p[0]) / 2), Math.max(a[1], p[1])), b = m ? 2 * m : Math.abs(a[0] - p[0]), hh = Math.abs(a[1] - p[1]); if (b && hh) lapp(`${kort(b, 4)} × ${mm(hh)}`, u, v - 15, F.tekst); }
    else if (this.p && this.over) { const [u, v] = sk(...this.p); x.strokeStyle = this.hand === 'legg' ? F.na : F.brudd; x.lineWidth = 1.6; x.beginPath(); x.moveTo(u - 7, v); x.lineTo(u + 7, v); x.moveTo(u, v - 7); x.lineTo(u, v + 7); x.stroke(); }
    if (!r.tom && !this.a && !this.tegnet && !this.ov) { const [u, v] = sk(0, 0); x.font = `500 ${klem(S * k * .045, 12.5, 15)}px "Schibsted Grotesk", sans-serif`; x.fillStyle = F.dempet; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText(this.app.smal ? 'Dra på arket for å tegne' : 'Dra på arket for å legge til stoff eller ta det bort', u, v + (this.app.smal ? 26 : 34)); }
    if (r.tom && !this.a) { const [u, v] = sk(0, S / 2); x.fillStyle = F.dempet; x.font = `600 ${klem(S * k * .05, 14, 19)}px "Schibsted Grotesk", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Dra fra ett hjørne til et annet', u, v); }
    x.restore();
  }
  // Spenningen fra topp til bunn, ved siden av snittet. Den er null i nøytralaksen
  _diagram(x, sk, k, F, lapp, st) {
    const { r } = this, S = this.ark[0], x0 = -.76 * S, w = .15 * S, vis = !this.ov || this.ov.ok.y, sig = this.Mv / r.W, so = -sig * r.o / r.c, su = sig * r.u / r.c, P = (s, y) => sk(x0 + s / Math.max(sig, 1e-12) * w, y), [nx, ny] = sk(x0, r.yT), [hx] = sk(Math.max(S / 2, r.x1) + .03 * S, 0);
    if (!vis) return; x.strokeStyle = F.na; x.lineWidth = 1.5; x.setLineDash([7, 5]); x.beginPath(); x.moveTo(nx - w * k - 6, ny); x.lineTo(hx, ny); x.stroke(); x.setLineDash([]); { const [cx, cy] = sk(r.xT, r.yT); x.fillStyle = F.na; x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill(); }
    if (this.Mv > 0) for (const [s, y, f] of [[so, r.topp, F.trykk], [su, r.bunn, F.strekk]]) { const [a, b] = P(s, y), [, c] = P(0, y); x.beginPath(); x.moveTo(nx, ny); x.lineTo(a, b); x.lineTo(nx, c); x.closePath(); x.fillStyle = f; x.globalAlpha = .26; x.fill(); x.globalAlpha = 1; x.strokeStyle = f; x.lineWidth = 2; x.beginPath(); x.moveTo(nx, ny); x.lineTo(a, b); x.lineTo(nx, c); x.stroke(); const n = Math.max(2, Math.round(Math.abs(c - ny) / 16)); x.lineWidth = 1; x.globalAlpha = .6; for (let i = 1; i < n; i++) { const yy = ny + (c - ny) * i / n; x.beginPath(); x.moveTo(nx, yy); x.lineTo(nx + (a - nx) * i / n, yy); x.stroke(); } x.globalAlpha = 1; lapp(`${s < 0 ? 'trykk' : 'strekk'} ${kort(Math.abs(s))}`, nx, b + (s < 0 ? -1 : 1) * (st + 5), f); }
    x.strokeStyle = F.tekst; x.lineWidth = 1.4; x.beginPath(); x.moveTo(...sk(x0, r.topp)); x.lineTo(...sk(x0, r.bunn)); x.stroke();
    const mx = (x0 + w + Math.min(-S / 2, r.x0)) / 2 + .015 * S, [a, b] = sk(mx, r.yT), [, c] = sk(mx, r.bunn); x.strokeStyle = F.dempet; x.lineWidth = 1; if (c - b > 26) { x.beginPath(); x.moveTo(a, b + 3); x.lineTo(a, c); x.moveTo(a - 4, c); x.lineTo(a + 4, c); x.stroke(); x.save(); x.translate(a, (b + c) / 2); x.rotate(-Math.PI / 2); lapp(kort(r.yT - r.bunn), 0, 0, F.na); x.restore(); }
  }

  // ---------- panelet ----------
  panel() {
    const { app } = this, ui = app.ui; document.body.classList.add('henger', 'snitter'); if (!ui.hengB || !this.el || !document.body.contains(ui.hengB)) {
      const e = this.el = {}; ui.hengB?.remove(); e.topp = h('div.snitttopp'); e.toy = h('div.fagtoy', { role: 'group', 'aria-label': 'Hva du gjør' }, ...[['legg', 'Legg til'], ['ta', 'Ta bort']].map(([id, n]) => h('button', { 'data-id': id, onclick: () => { this.hand = id; this._knapper(); app.rordBilde(100); } }, n)), e.likt = h('button', { title: 'Det du gjør på den ene siden, skjer på den andre også', onclick: () => { this.likt = !this.likt; this._knapper(); this.lagre(); } }, 'Speil')); e.felt = h('div.snittmaal', { role: 'group', 'aria-label': 'Mål i millimeter' }); e.dom = h('p.fagdom', { role: 'status', 'aria-live': 'polite' }); e.tab = h('dl.snitttall'); e.last = h('div.snittlast'); e.steg = h('div.stegegen'); e.det = h('details', { ontoggle: () => { this.apen = e.det.open; this._steg(); } }, h('summary', {}, 'Vis utregningen'), e.steg); e.kn = h('div.knapper');
      ui.rot.append(ui.hengB = h('section#snittpanel', { 'aria-label': 'Tverrsnittet' }, ...ui.regnvalg('tverrsnitt'), e.topp, e.felt, e.toy, e.last, e.dom, e.vei = h('div.snittvei', {}, h('button.lenke', { onclick: () => this.utfordring() }, 'Hvor stiv klarer du?'), h('button.lenke', { onclick: () => this.oving() }, 'Få en oppgave å regne')), e.tab, e.det, e.kn)); new ResizeObserver(() => { if (app.heng === this && app.smal && !this.drar && ui.hengB && ui.hengB.offsetHeight !== this._ph) { this._ph = ui.hengB.offsetHeight; if (!app._flyttet) app.tilpass(); } }).observe(ui.hengB);
    }
    const e = this.el, { d, utf } = this;
    ui.hengB.classList.toggle('over', !!this.ov); if (this.ov) { this._ov(); fyll(e.felt); fyll(e.last); this._ovKnapper(); this._tall(); return; }
    fyll(e.topp, utf ? h('div.snittutf', {}, h('strong', {}, 'Flytt stoffet'), h('p', {}, `Du har ${tusen(T.STOFF)} mm² å bruke. Hvor stiv kan du få den? ${this.app.lysbord > .2 ? 'Hvitt' : 'Svart'} stoff gjør nesten ingen nytte.`)) : h('div.maler', { role: 'group', 'aria-label': 'Begynn med' }, ...T.MALER.map(m => h('button', { 'data-id': m.id, 'aria-pressed': String(d.mal === m.id), 'aria-label': m.navn, title: m.navn, onclick: () => this.velgMal(m.id) }, this._ikon(m), h('span', {}, m.navn)))), !utf && this.notat && h('p.notat', {}, this.notat));
    const m = !utf && d.mal && T.mal(d.mal); e.felt.hidden = !m; fyll(e.felt, m && m.felt.map(([id, navn]) => this._felt(navn, id, m))); this._last(); this._knapper(); this._tall();
    fyll(e.kn, h('button.vanlig', { onclick: () => this.angre(), disabled: !this.spor.length }, 'Angre'), utf ? h('button.vanlig', { onclick: () => { this.husk(); this.sett(FIRKANT()); } }, 'Forfra') : h('button.vanlig', { onclick: () => this.snu() }, 'Snu'), utf ? h('button.hoved', { onclick: () => this._ferdig() }, 'Ferdig') : h('button.hoved', { disabled: this.r.tom || this.r.biter > 1, onclick: () => this.tilBjelke() }, 'Lag bjelke'));
  }
  _ikon(m) { const c = h('canvas', { width: 60, height: 48, 'aria-hidden': 'true' }), x = c.getContext('2d'), d = T.fraMal(m.id, T.standard(m.id)), r = T.regn(d), k = Math.min(40 / r.bredde, 40 / r.h); x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--tekst') || '#eee'; x.fillStyle = this.app.o.tema === 'lys' ? '#1b1813' : '#f3ecdf'; for (const b of r.B) for (const s of b.seg) x.fillRect(30 + s[0] * k, 24 + (r.h / 2 - b.y1) * k, (s[1] - s[0]) * k, (b.y1 - b.y0) * k + .4); return c; }
  _felt(navn, id, m) { const les = s => { const v = parseFloat(String(s).replace(',', '.')); return v > 0 && v <= 3000 ? +v.toFixed(2) : null; }, i = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: String(this.d.v[id]).replace('.', ','), 'aria-label': `${navn} i mm`, onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }, oninput: () => i.setAttribute('aria-invalid', String(les(i.value) === null)), onchange: () => { const v = les(i.value), ny = { ...this.d.v, [id]: v }, f = v === null ? 'Skriv et tall i millimeter.' : m.feil(ny); if (f) { this.app.ui.si(f, 4000); i.value = String(this.d.v[id]).replace('.', ','); i.setAttribute('aria-invalid', 'false'); return; } if (v === this.d.v[id]) return; this.husk(); this.minst = 0; const n = [...this.el.felt.querySelectorAll('input')].indexOf(i); this._forrige(); this.sett(T.fraMal(this.d.mal, ny, !!this.d.snudd)); setTimeout(() => { if (document.activeElement === document.body) this.el?.felt.querySelectorAll('input')[n]?.focus(); }); } }); return h('label.maalfelt', {}, h('span', {}, navn), i); }
  _last() {
    const { app } = this, e = this.el; if (this.utf) { fyll(e.last, h('p.svak', {}, `Best så langt: ${this.best > 1.005 ? `${kort(this.best)} ganger` : 'ingen ennå'}. Ramma er ${T.RAMME} × ${T.RAMME} mm, og ingen del kan være tynnere enn ${T.TYNNEST} mm.`)); return; }
    e.Mf = h('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Momentet', onkeydown: q => { q.stopPropagation(); if (q.key === 'Enter') q.target.blur(); }, oninput: q => q.target.setAttribute('aria-invalid', String(lesM(q.target.value) === null)), onchange: q => { const v = lesM(q.target.value); if (v !== null) this.settM(v); else this.app.ui.si('Skriv et moment, for eksempel «4,2 kNm» eller «300 Nm».', 4000); q.target.setAttribute('aria-invalid', 'false'); q.target.value = moment(this.M).replace(NB, ' '); } });
    e.Mr = h('input', { type: 'range', min: 0, max: 1000, step: 1, 'aria-label': 'Dra for å bøye bjelken', oninput: q => { if (!this._drarM) app.lyd.start(); this._drarM = true; this.settM(+(this._maks() * q.target.value / 1000).toPrecision(3)); }, onchange: () => { this._drarM = false; app.rordBilde(200); } });
    fyll(e.last, h('label.snittdra', {}, h('span', {}, 'Bøy den'), e.Mr), h('div.par', {}, h('label.maalfelt', {}, h('span', {}, 'Moment'), e.Mf), h('label.maalfelt', {}, h('span', {}, 'Stoff'), h('select', { 'aria-label': 'Stoff', onchange: q => this.settMat(q.target.value) }, ...[...STOFFER, ...METALLER].map(i => h('option', { value: i, selected: i === this.mat }, MATERIALER[i].navn))))), e.sig = h('p.fagdom', { role: 'status', 'aria-live': 'polite' }));
  }
  _knapper() { const e = this.el; for (const b of e.toy.children) b.setAttribute('aria-pressed', String(b === e.likt ? this.likt : b.dataset.id === this.hand)); }
  _tall() {
    const e = this.el, { r, utf } = this; if (!e) return; if (this.ov) { const alle = this.ov.S.every(q => this.ov.ok[q.id]); fyll(e.dom); fyll(e.tab); e.det.hidden = !alle && !this.ov.vist; this._steg(); return; } if (r.tom) { fyll(e.dom, 'Velg en form over, eller dra på arket.'); fyll(e.tab); e.det.hidden = true; if (e.sig) fyll(e.sig); return; } e.det.hidden = utf; const par = (n, v, t) => h('div', { title: t }, h('dt', {}, n), h('dd', {}, v));
    if (utf) { const D = this.D || T.dom(this.d); fyll(e.dom, D.ok ? h('span', {}, ...(Math.abs(D.stiv - 1) < .005 ? [h('b', {}, 'Like stiv'), ' som firkanten du begynte med.'] : [h('b', {}, `${kort(D.stiv)} ganger`), ' så stiv som firkanten.']), h('span.snittst', { role: 'img', 'aria-label': `${D.stjerner} av 3 stjerner` }, ...T.MEDALJER.map(m => h('i', { class: D.stiv >= m ? 'paa' : '' }, ik(D.stiv >= m ? 'stjernef' : 'stjerne'), String(m).replace('.', ',')))), D.stjerner === 3 ? ' Nesten alt stoffet ligger ytterst nå. Slik er det en stålbjelke fikk formen sin.' : '') : D.hvorfor); e.dom.classList.toggle('feil', !D.ok); fyll(e.tab, par('Brukt, mm²', `${tusen(r.A)} av ${tusen(T.STOFF)}`), par('Igjen, mm²', tusen(Math.max(0, T.STOFF - r.A)))); return; }
    e.dom.classList.toggle('feil', r.biter > 1); fyll(e.dom, r.biter > 1 ? `Den er i ${r.biter} løse biter. Da glir de på hverandre, og det er ikke noe å regne på før de henger sammen.` : Math.abs(r.stiv - 1) < .005 ? 'Den er like stiv som et kvadrat med like mye stoff.' : [h('b', {}, `${kort(r.stiv)} ganger`), ` så stiv som et kvadrat med like mye stoff.`, r.skjev ? ' Den er skjev, så tallene gjelder når den holdes rett og ikke får bøye seg til siden.' : '']);
    if (r.biter > 1) { fyll(e.tab); if (e.sig) fyll(e.sig); this._steg(); return; }
    fyll(e.tab, par('Areal A', `${tusen(r.A)} mm²`), par('Tyngdepunkt', `${kort(r.yT - r.bunn, 4)} mm oppe`), par('Arealmoment I', r.I >= 1e6 ? `${kort(r.I / 1e6, 4)} · 10⁶ mm⁴` : `${tusen(r.I)} mm⁴`), par('Motstand W', r.W >= 1e6 ? `${kort(r.W / 1e6, 4)} · 10⁶ mm³` : `${tusen(r.W)} mm³`));
    if (e.Mf && document.activeElement !== e.Mf) e.Mf.value = moment(this.M).replace(NB, ' '); if (e.Mr && !this._drarM) e.Mr.value = String(Math.round(1000 * this.M / this._maks())); const { m } = this, q = this.st, b = q.bruk, lik = Math.abs(r.o - r.u) < 1e-6 * r.h, pr = v => `${v < .0095 ? kort(100 * v, 1) : Math.round(100 * v)}${NB}%`; if (e.sig) {
      const s = Math.max(q.topp, q.bunn), hvor = lik ? 'øverst og nederst' : r.u > r.o ? 'nederst' : 'øverst'; e.sig.classList.toggle('feil', b > 1); let t; if (m.fy) t = b > 1 ? `${m.navn} flyter ved ${kort(q.ft)}${NB}MPa, og her er det ${kort(s)} ${hvor}.` : `${kort(s)}${NB}MPa ${hvor}. ${m.navn} flyter ved ${kort(q.ft)}, så den bruker ${pr(b)}.`;
      else if (b > 1) t = `${m.navn} ryker i ${q.iTrykk ? 'trykk' : 'strekk'} ved ${kort(q.iTrykk ? q.fc : q.ft)}${NB}MPa, og her er det ${kort(q.iTrykk ? q.topp : q.bunn)} ${q.iTrykk ? 'øverst' : 'nederst'}.`; else t = `Strekk nederst: ${kort(q.bunn)} av ${kort(q.ft)}${NB}MPa. Trykk øverst: ${kort(q.topp)} av ${kort(q.fc)}. Den bruker ${pr(b)}.`;
      const f = this.foer; fyll(e.sig, t, f && f.M === this.M && Math.abs(f.bruk - b) > .004 ? h('span.snittfoer', {}, ` Med ${f.navn} var det ${pr(f.bruk)}.`) : null); } this._steg();
  }
  _steg() { const e = this.el; if (!e?.det || e.det.hidden || !e.det.open) return; fyll(e.steg, ...T.steg(this.d, this.M).map(([t, L]) => h('div.steg', {}, h('h4', {}, t), ...L.map(l => h('p', {}, l)))), h('button.lenke', { onclick: () => this.kopier() }, 'Kopier utregningen')); }
  async kopier() { const t = T.somTekst(this.d, this.M); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { /* prøver uten */ } this.app.ui.si(ok ? 'Utregningen er kopiert.' : 'Fikk ikke kopiert. Marker teksten i stedet.', 3500); return ok; }
  tilBjelke() { const { app, r } = this, L = +(r.h * 20 / 1e3).toPrecision(1), F = +(4 * this.st.kap * .5 / (L * 1e3)).toPrecision(1); this._skriv(); app.regnEgen({ stotte: 'to', L, a: 0, c: L, h: r.h / 1e3, b: .05, mat: this.mat, laster: [{ F, x: L / 2 }], q: 0, egen: false, prof: { slag: 'snitt', R: this.d.R } }); }
}
