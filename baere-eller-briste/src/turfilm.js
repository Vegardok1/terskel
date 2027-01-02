// Filmen av turen: alt som ble gjort, spilles om igjen i den samme verdenen. Først fort, så den siste biten i vanlig fart.
import { Turen } from './turvis.js';
import { Tur, H } from './tur.js';
import { skriv, del, filmvindu, skjermfor, W, HO, SKALA } from './paradefilm.js';
const klem = (v, a, b) => (v < a ? a : v > b ? b : v), kopi = P => P.map(p => [...p]), SLUTT = 5;
export class TurFilm extends Turen {
  constructor(par) {
    const { args, logg } = par.spill; super(skjermfor(par.app, { tur: { lue: par.lue, modus: par.modus, n: 9, port: 1, dor: 1, ake: 1, luft: 1 } })); this.nr = par.nr; this.T = new Tur(...args); this.kam = null; this.lue = par.lue; this.flagg = 0; this.status = 'gaar'; this.ballongord = this.baller = true; this.logg = logg; this.p = 0; this.ts = 0; this.rest = 0; this.akt = 'kjor'; this.ta = 0; this.tf = 0; this.ferdig = false; this.brett = args[1]?.brett || null; if (!this.brett) this.nr = -1;
    let t = 0, slutt = 0; this.streker = []; for (const e of logg) { if (typeof e === 'number') t += e; else if (e[0] === 'tegn') this.streker.push({ t, P: e[1][0] }); else if (e[0] === 'slutt') slutt = t; } this.lengde = slutt || t; this.fart = klem((this.lengde - SLUTT) / 8, 1, 14); this.sekunder = Math.max(0, this.lengde - SLUTT) / this.fart + Math.min(SLUTT, this.lengde) + 4;
  }
  _kort() {} _brettkort() {} _luer() {} _kjorK() {} lagre() {} _fort() { return false; }
  steg(dt) {
    dt = Math.min(dt, .05); this.t += dt; this.tf += dt; this.ta += dt; const { T } = this, v = this.ts < this.lengde - SLUTT ? this.fart : 1, fra = performance.now(); this.rest += dt * v;
    while (this.p < this.logg.length && this.rest > 0) { const e = this.logg[this.p++]; if (typeof e === 'number') { T.steg(e); this.ts += e; this.rest -= e; for (const q of T.nye) this._hendt(q); if (performance.now() - fra > 40) { this.rest = 0; break; } } else this._gjor(e); }
    const n = this.streker[0]; while (this.streker.length && this.streker[0].t <= this.ts + 1e-9) this.streker.shift(); const m = this.streker[0], f = .4 * v; this.strek = null; this.penn_ = m && m.t - this.ts < f ? { P: del(m.P, 1 - (m.t - this.ts) / f), pris: 0 } : null;
    this._kamera(dt); this._akeskritt(dt); this._skrittlyd(); if (T.status === 'slutt' && this.status !== 'slutt') { const k = this.nr; this.nr = Math.max(0, k); this._slutt(); this.nr = k; this.slo = false; this.nylue = null; } if (T.hvordan === 'hjem') this._lyst = Math.min(1, this._lyst + dt / .8);
    for (const q of this.raketter) if (!q.smalt && this.t > q.t + .75) { q.smalt = true; if (q.lyd) this.app.lyd.fyr('smell', { niva: .12, rate: 1, pan: q.x * 1.6 - .8, lys: 2400 }); } this.raketter = this.raketter.filter(q => this.t < q.t + 2.9); this.glimt = this.glimt.filter(g => (g.a += dt / g.liv) < 1); this.ord = [];
    if (this.akt === 'kjor' && (this.p >= this.logg.length || this.ts > this.lengde + .9)) { this.akt = 'slutt'; this.ta = 0; } else if (this.akt === 'slutt' && this.ta > 2.8) this.ferdig = true; return true;
  }
  // Meterne står først når overskriften er borte. Etappene trenger ikke tavle i filmen
  _tavle(x, B, Hs, t) { if (!this.brett && this.akt === 'kjor' && this.ta > 3) super._tavle(x, B, Hs, t); }
  _gjor([navn, a]) { const { T } = this; if (navn === 'slutt') return; if (navn === 'blekk') { T.blekk = a[0]; return; } const r = T[navn](...a.map(q => (Array.isArray(q) ? kopi(q) : q))); if (navn === 'stjerne' && r) { this._formr(a[0], r.type === 'hjerte'); this._hendt(r); } if (navn === 'tegn') { for (const t of r || []) t.fodt_ = this.t; const P = a[0]; this.app.lyd.klikk('sett'); for (let i = 0; i < P.length; i += Math.max(1, Math.ceil(P.length / 8))) this._gnist(P[i][0], P[i][1], 1); } }
  get andel() { return this.akt === 'slutt' ? klem(.9 + this.ta / 28, 0, 1) : Math.min(.9, this.tf / this.sekunder); }
  bilde(x) {
    const V = this.app.view, sk = (a, b) => [W / 2 + (a - V.cx) * V.k, HO / 2 - (b - V.cy) * V.k]; x.setTransform(SKALA, 0, 0, SKALA, 0, 0); this.strek = this.penn_; this.tegn(x, sk, V.k); this.strek = null; const u = this.ta, { T } = this, hjem = T.hvordan === 'hjem';
    if (this.akt === 'kjor') { const a = klem(u * 4, 0, 1) * klem((3 - u) * 2, 0, 1); skriv(x, this.brett ? 'Kommer han' : 'Hvor langt', W / 2, 92, 40, { a }); skriv(x, this.brett ? 'seg hjem?' : 'kommer han?', W / 2, 134, 40, { a }); if (this.ts < this.lengde - SLUTT && this.fart > 1.4) skriv(x, `${Math.round(this.fart)}x`, W - 34, 44, 20, { a: .7 }); }
    else { const a = klem(u * 3, 0, 1), g = x.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, `rgb(5 9 22 / ${.86 * a})`); g.addColorStop(.7, `rgb(5 9 22 / ${.66 * a})`); g.addColorStop(1, 'rgb(5 9 22 / 0)'); x.fillStyle = g; x.fillRect(0, 0, W, 300); if (this.brett) { skriv(x, hjem ? 'Han kom hjem!' : 'Ikke helt hjem.', W / 2, 108, 38, { a, farge: hjem ? '#ffcf5a' : '#fff' }); skriv(x, hjem ? 'Klarer du det?' : 'Klarer du det bedre?', W / 2, 148, 21, { a: klem((u - .5) * 3, 0, 1), tung: 600 }); } else { skriv(x, `${Math.floor(T.d)} meter`, W / 2, 118, 54, { a, farge: '#ffcf5a' }); skriv(x, 'Hvor langt kommer din?', W / 2, 160, 21, { a: klem((u - .5) * 3, 0, 1), tung: 600 }); } }
    skriv(x, 'Bære eller briste', W / 2, HO - 26, 19, { a: .92 });
  }
}
export const visFilm = par => filmvindu(par, new TurFilm(par), 'turen', 'Film av turen');
