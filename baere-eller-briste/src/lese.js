// Leseøkt i Dalen: en klokke du ikke trenger å se på. Noen går gjennom dalen og tenner en lykt for hvert minutt, og klokkene ringer når tiden er ute.
import { h } from './ui.js';
import { hzFor } from './tone.js';
import { KLOKKETONER } from './klangtun.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), myk = u => (u = klem(u, 0, 1)) * u * (3 - 2 * u), toe = n => String(n).padStart(2, '0');
export const LENGDER = [15, 25, 50], PAUSE = 5, MUSIKK = [['hjem', 'Lofi'], ['dalen', 'Vinter'], [null, 'Stille']];
const RING = [[66, 0], [71, .5], [69, 1], [62, 1.5], [66, 2.6], [69, 3.1], [74, 3.6], [71, 4.1], [62, 5.2]], KORT = [[69, 0], [74, .5]]; // tonene klokkene slår, og når
const GANGFART = .85, idag = (d = new Date()) => `${d.getFullYear()}${toe(d.getMonth() + 1)}${toe(d.getDate())}`;
export const varighet = m => { const t = Math.floor(m / 60), r = Math.round(m % 60); return [t && `${t} ${t === 1 ? 'time' : 'timer'}`, (r || !t) && `${r} ${r === 1 ? 'minutt' : 'minutter'}`].filter(Boolean).join(' og '); };
export const klokketid = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${toe(s % 60)}`; };

// Regnskapet: { d: { dag: [minutter, økter] }, m: minutter til sammen, n: økter til sammen }
export const regnskap = raa => { const R = { d: {}, m: 0, n: 0 }; if (raa && typeof raa === 'object') { R.m = klem(+raa.m || 0, 0, 1e6); R.n = klem(Math.floor(+raa.n || 0), 0, 1e5); for (const [k, v] of Object.entries(raa.d || {})) if (/^\d{8}$/.test(k) && Array.isArray(v)) R.d[k] = [klem(+v[0] || 0, 0, 1440), klem(Math.floor(+v[1] || 0), 0, 999)]; } return R; };
export function foer(raa, min, hel, dag = idag()) { const R = regnskap(raa), D = R.d[dag] || [0, 0]; R.d[dag] = [D[0] + min, D[1] + (hel ? 1 : 0)]; R.m += min; R.n += hel ? 1 : 0; for (const k of Object.keys(R.d).sort().slice(0, -60)) delete R.d[k]; return R; }

// Hvor lyktene står, og hvor lyktetenneren er t sekunder inn i økta
export function plasser(n, slutt, skilt = [], start = -9) { const d = klem((slutt - start) / n, 1.2, 5.2); return Array.from({ length: n }, (_, i) => { let x = slutt - (n - 1 - i) * d; const s = skilt.find(s => Math.abs(s - x) < 1.1); if (s !== undefined && d > 2.4) x = s + (x < s ? -1.15 : 1.15); return x; }); }
export function sted(X, t) { const j = Math.floor(t / 60); if (j >= X.length) return { x: X[X.length - 1] - .42, gar: false }; const a = (j ? X[j - 1] : X[0] - Math.max(2, (X[1] ?? X[0] + 4) - X[0])) - .42, b = X[j] - .42, g = Math.min(56, Math.abs(b - a) / GANGFART), u = (t - j * 60 - (60 - g)) / g; return { x: a + (b - a) * klem(u, 0, 1), gar: u > 0 && u < 1 }; }

// Klokkene legges i køen med en gang økta begynner, så de slår på sekundet også når fanen ligger bak en annen. Gir en funksjon som tar dem tilbake
export function ring(lyd, om, noter = RING) {
  return lyd._trygt(() => {
    lyd.start(); const c = lyd.ctx; if (!c || !lyd.inn) return null; const ut = c.createGain(), O = []; ut.gain.value = .13; ut.connect(lyd.inn);
    for (const [m, d] of noter) { const t = c.currentTime + om + d, f = hzFor(m) / 2; for (const [r, a, T] of KLOKKETONER) { const o = c.createOscillator(), g = c.createGain(), k = r === 2.4 && [2, 7, 9].includes(m % 12) ? 2.5 : r; o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .005); g.gain.exponentialRampToValueAtTime(1e-4, t + 4.6 * T); o.connect(g); g.connect(ut); o.start(t); o.stop(t + 4.6 * T + .05); O.push(o); } }
    return () => { const n = c.currentTime; ut.gain.setTargetAtTime(0, n, .05); setTimeout(() => { for (const o of O) try { o.stop(); } catch { /* alt stoppet */ } ut.disconnect(); }, 400); };
  }) || null;
}

export class Leseokt {
  constructor(dal) {
    const { app } = dal, I = app.innst.leser || {}; Object.assign(this, { dal, app, slag: 'velg', min: LENGDER.includes(I.min) ? I.min : 25, hva: String(I.hva || '').slice(0, 60), musikk: app.innst.musikk === false ? null : I.musikk === undefined ? 'hjem' : I.musikk, fri: 0, R: regnskap(app.innst.lest), brukt: 0, X: [], sist: performance.now() });
    const g = app.innst.lesegaar; this.igjen = g && LENGDER.includes(g.min) && g.brukt >= 0 && g.brukt < g.min * 60 && Date.now() - g.naar < 36e5 * 6 ? g : null; this.vekke = () => { this.sist = performance.now(); document.body.classList.remove('leserro'); }; for (const v of ['pointermove', 'pointerdown', 'keydown']) addEventListener(v, this.vekke, true); this.puls = setInterval(() => this._puls(), 500);
  }
  get gaar() { return this.slag === 'gaar'; }
  get tid() { return this.brukt + (this.fra ? (Date.now() - this.fra) / 1e3 : 0); } // sekunder inn i økta, uten pausene
  get spiller() { return this.gaar && this.fra ? this.musikk : this.slag === 'pause' ? (this.musikk ? 'dalen' : null) : null; }

  begynn(g = null) {
    const { app, dal } = this; if (g) Object.assign(this, { min: g.min, hva: g.hva || '', brukt: g.brukt }); else this.brukt = 0; this.igjen = null; app.settInnst({ leser: { min: this.min, hva: this.hva, ...(this.musikk !== undefined && { musikk: this.musikk }) } }); this.slag = 'gaar'; dal.valgt = null; dal.maal = null;
    const k = dal.tomter.find(q => q.o.id === 'ringpaa'); this.X = plasser(this.min, dal.land + .6, dal.tomter.filter(q => !q.skip).map(q => q.x)); this.gaaer = { x: sted(this.X, this.brukt).x, y: -.34, s: 1.04, v: .85, ro: 1, m: 2.2, t: '#e2ae55', hud: '#e8b98a', bl: 0 }; this.bak = k; if (this.temaFoer === undefined) { this.temaFoer = document.documentElement.dataset.theme ?? null; document.documentElement.dataset.theme = 'dark'; app.tema(); } this.fortsett(); try { navigator.wakeLock?.request('screen').then(l => { this.laas = l; if (this.borte) l.release(); }, () => {}); } catch { /* ikke lov her */ }
  }
  fortsett() { this.fra = Date.now(); this.stans = this.app.innst.lyd === false ? null : ring(this.app.lyd, this.min * 60 - this.brukt); this._etter(); }
  hvil() { this.brukt = this.tid; this.fra = 0; this.stans?.(); this.stans = null; this._etter(); }
  _etter() { this._husk(); this.dal.panel(); this.app._musikk(true); this.app.rordBilde(1500); }
  _husk() { this.app.settInnst({ lesegaar: this.gaar ? { min: this.min, hva: this.hva, brukt: Math.round(this.tid), naar: Date.now() } : null }); }
  // Hvert halve sekund, også når fanen ligger bak
  _puls() {
    if (this.borte) return; if (this.gaar && this.fra) { const t = this.tid; if (t >= this.min * 60) { this.ferdig(); return; } if (this.tall) { const s = klokketid(this.min * 60 - t); if (this.tall.textContent !== s) this.tall.textContent = s; } if (Math.floor(t / 20) !== this._l) { this._l = Math.floor(t / 20); this._husk(); this.app.rordBilde(1500); } if (performance.now() - this.sist > 5000 && !document.body.matches(':has(#dalpanel :focus-visible)')) document.body.classList.add('leserro'); }
    if (this.slag === 'pause') { const t = PAUSE * 60 - (Date.now() - this.fra) / 1e3; if (t <= 0) { this.slag = 'velg'; this.fra = 0; this.stans = null; this.klar = true; this._etter(); } else if (this.tall) this.tall.textContent = klokketid(t); }
  }
  ferdig() { this.brukt = this.min * 60; this.fra = 0; this.stans = null; this.slag = 'ferdig'; this.R = foer(this.R, this.min, true); this.app.settInnst({ lest: this.R, lesegaar: null }); document.body.classList.remove('leserro'); if (!this.app.ro) this.dal.fyrverk = this.dal.tid; this._etter(); }
  // Ga du deg før tiden, teller minuttene likevel, men ikke som en hel økt
  avslutt() { const m = Math.floor(this.tid / 60); this.stans?.(); this.stans = null; this.fra = 0; this.fikk = m; if (m > 0) this.R = foer(this.R, m, false); this.slag = 'velg'; this.app.settInnst({ lest: this.R, lesegaar: null }); this._lystema(); this._etter(); }
  pause() { this.slag = 'pause'; this.fra = Date.now(); this.stans = this.app.innst.lyd === false ? null : ring(this.app.lyd, PAUSE * 60, KORT); this._lystema(); const q = ['marimbaen', 'stemden', 'ringpaa'].map(id => this.dal.tomter.find(q => q.o.id === id)).find(q => q?.f); this.tun = !!q; if (q) this.dal.til(q); this._etter(); }
  _lystema() { if (this.temaFoer === undefined) return; if (this.temaFoer === null) delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = this.temaFoer; this.temaFoer = undefined; this.app.tema(); }
  av() { if (this.borte) return; if (this.gaar) { this.brukt = this.tid; this.fra = 0; this._husk(); } this.borte = true; clearInterval(this.puls); this.stans?.(); this.laas?.release?.().catch?.(() => {}); for (const v of ['pointermove', 'pointerdown', 'keydown']) removeEventListener(v, this.vekke, true); document.body.classList.remove('leser', 'leserro'); this._lystema(); }

  // ---------- panelet ----------
  _sum() { const D = this.R.d[idag()]; return this.R.m ? h('p.svak', {}, `${D ? `I dag: ${varighet(D[0])}. ` : ''}Til sammen: ${varighet(this.R.m)}.`) : null; }
  panel() {
    const { app, dal } = this, knapp = (t, fn, k = 'vanlig') => h(`button.${k}`, { onclick: fn }, t); document.body.classList.toggle('leser', this.gaar); this.tall = null;
    if (this.gaar) return [h('div.lestid', { role: 'timer', 'aria-label': 'Tid igjen' }, this.tall = h('b', {}, klokketid(this.min * 60 - this.tid)), h('span', {}, this.fra ? this.hva || 'igjen' : 'Klokka står')), h('div.knapper', {}, this.fra ? knapp('Pause', () => this.hvil()) : knapp('Fortsett', () => this.fortsett(), 'hoved'), knapp(MUSIKK.find(m => m[0] === this.musikk)[1], () => { this.musikk = MUSIKK[(MUSIKK.findIndex(m => m[0] === this.musikk) + 1) % 3][0]; app.settInnst({ leser: { min: this.min, hva: this.hva, musikk: this.musikk } }); this._etter(); }), knapp('Avslutt', () => this.avslutt()))];
    if (this.slag === 'pause') return [h('div.lestid', { role: 'timer', 'aria-label': 'Pause igjen' }, this.tall = h('b', {}, klokketid(PAUSE * 60 - (Date.now() - this.fra) / 1e3)), h('span', {}, 'pause')), h('p', {}, this.tun ? 'Reis deg og rør litt på deg. Eller spill på klangtunet.' : 'Reis deg og rør litt på deg.'), h('div.knapper', {}, knapp('Ny økt nå', () => { this.stans?.(); this.stans = null; this.fra = 0; this.slag = 'velg'; this._etter(); }))];
    if (this.slag === 'ferdig') return [h('h2', {}, `${this.min} minutter. Bra jobbet.`), h('p', {}, `${this.hva ? `${this.hva}. ` : ''}${this.R.n === 1 ? 'Dalen din har fått sin første faste lykt.' : `Dalen din har fått en fast lykt til. Nå er det ${this.R.n}.`}`), this._sum(), h('div.knapper', {}, knapp('Ta fem minutter', () => this.pause(), 'hoved'), knapp('En økt til', () => this.begynn()))];
    const felt = h('input', { type: 'text', maxlength: 60, value: this.hva, 'aria-label': 'Hva skal du gjøre?', placeholder: 'Hva skal du gjøre? Kan stå tomt', autocomplete: 'off', oninput: e => { this.hva = e.target.value.trim(); }, onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') this.begynn(); } }), g = this.igjen;
    if (g) return [h('h2', {}, 'Du var midt i en økt'), h('p', {}, `${g.hva ? `${g.hva}. ` : ''}Det er ${klokketid(g.min * 60 - g.brukt)} igjen.`), h('div.knapper', {}, knapp('Fortsett', () => this.begynn(g), 'hoved'), knapp('Ny økt', () => { this.igjen = null; app.settInnst({ lesegaar: null }); dal.panel(); }))];
    return [h('h2', {}, this.klar ? 'Klar for en økt til?' : 'Les i dalen'), h('p', {}, this.fikk > 0 ? `Du fikk ${varighet(this.fikk)}. De teller.` : 'Dalen holder deg med selskap mens du jobber. En lykt tennes for hvert minutt, og klokkene ringer når tiden er ute.'), app.ui._valgrad('Hvor lenge', LENGDER, this.min, v => { this.min = v; }, v => `${v} min`), felt, app.ui._valgrad('Musikk', MUSIKK, MUSIKK.find(m => m[0] === this.musikk), v => { this.musikk = v[0]; }, v => v[1]), this._sum(), h('div.knapper', {}, knapp('Begynn', () => this.begynn(), 'hoved'))];
  }

  // ---------- i dalen ----------
  steg() { if (!this.gaar && this.slag !== 'ferdig') return; const s = sted(this.X, this.tid), p = this.gaaer; p.x = s.x; p.ro = s.gar && this.fra ? 0 : 1; }
  get px() { return (this.gaaer?.x ?? 0) + .8; }
  get p() { return this.gaar || this.slag === 'ferdig' ? klem(this.tid / (this.min * 60), 0, 1) : 0; }
  // Mot slutten gryr det bak fjellene
himmel(x, W, Y0) { const a = myk((this.p - .62) / .38); if (a <= 0) return; let g = x.createLinearGradient(0, 0, 0, Y0); g.addColorStop(0, `rgb(38 52 104 / ${.35 * a})`); g.addColorStop(.38, `rgb(110 74 128 / ${.5 * a})`); g.addColorStop(.64, `rgb(226 118 92 / ${.62 * a})`); g.addColorStop(1, `rgb(255 200 124 / ${.8 * a})`); x.fillStyle = g; x.fillRect(0, 0, W, Y0 + 40); const X = W * .66, Y = Y0 * (.86 - .3 * a), R = Math.max(W, Y0) * .5; g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgb(255 226 160 / ${.75 * a})`); g.addColorStop(.12, `rgb(255 200 124 / ${.42 * a})`); g.addColorStop(1, 'rgb(255 170 100 / 0)'); x.fillStyle = g; x.fillRect(0, 0, W, Y0 + 40); }
  tegn(x, sk, k, va, vb, t) { const T = this.tid + (this.slag === 'ferdig' ? 2 : 0), ute = this.gaar || this.slag === 'ferdig'; if (!ute) return; this.X.forEach((X, j) => { if (X > va - 2 && X < vb + 2) lykt(x, sk, k, X, this.dal.bakke(X) - .3, klem((T - (j + 1) * 60) / .9 + (T >= (j + 1) * 60 ? .05 : 0), 0, 1), t + j); }); const p = this.gaaer; if (p.x > va - 1 && p.x < vb + 1) { this.dal._mann(x, sk, k, p, t, false); bok(x, sk, k, p, this.dal.bakke(p.x) + p.y, t); } }
}

// En gatelykt i snøen. a: hvor mye den lyser
export function lykt(x, sk, k, X, y, a, t, dag = false) {
  const [u, v] = sk(X, y), s = k * 1.0, lx = u + .2 * s, ly = v - 1.12 * s, f = a * (.94 + .06 * Math.sin(t * 5.1) * Math.sin(t * 2.3)); x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  if (f > .01 && !dag) { let g = x.createRadialGradient(u + .1 * s, v, 0, u + .1 * s, v, 1.5 * s); g.addColorStop(0, `rgb(255 204 120 / ${.55 * f})`); g.addColorStop(1, 'rgb(255 196 100 / 0)'); x.save(); x.translate(0, v * .7); x.scale(1, .3); x.fillStyle = g; x.beginPath(); x.arc(u + .1 * s, v, 1.5 * s, 0, 7); x.fill(); x.restore(); g = x.createRadialGradient(lx, ly, 0, lx, ly, 1.7 * s); g.addColorStop(0, `rgb(255 206 122 / ${.5 * f})`); g.addColorStop(.25, `rgb(255 190 96 / ${.2 * f})`); g.addColorStop(1, 'rgb(255 190 96 / 0)'); x.fillStyle = g; x.fillRect(lx - 1.7 * s, ly - 1.7 * s, 3.4 * s, 3.4 * s); }
  x.strokeStyle = dag ? '#3a4046' : '#0f1216'; x.lineWidth = Math.max(1.5, .055 * s); x.beginPath(); x.moveTo(u, v); x.lineTo(u, v - 1.22 * s); x.quadraticCurveTo(u, v - 1.38 * s, u + .12 * s, v - 1.38 * s); x.quadraticCurveTo(lx, v - 1.38 * s, lx, v - 1.27 * s); x.stroke(); x.lineWidth = Math.max(2, .1 * s); x.beginPath(); x.moveTo(u, v); x.lineTo(u, v - .16 * s); x.stroke();
  const b = .085 * s, H = .2 * s; x.fillStyle = f > .01 ? `rgb(255 ${Math.round(196 + 40 * f)} ${Math.round(110 + 80 * f)} / ${.35 + .65 * f})` : dag ? 'rgb(120 130 138 / .6)' : 'rgb(120 134 150 / .28)'; x.beginPath(); x.moveTo(lx - b, ly - H / 2); x.lineTo(lx + b, ly - H / 2); x.lineTo(lx + b * .72, ly + H / 2); x.lineTo(lx - b * .72, ly + H / 2); x.closePath(); x.fill(); x.lineWidth = Math.max(1, .025 * s); x.stroke(); x.fillStyle = dag ? '#3a4046' : '#0f1216'; x.beginPath(); x.moveTo(lx - b * 1.35, ly - H / 2); x.lineTo(lx, ly - H * .86); x.lineTo(lx + b * 1.35, ly - H / 2); x.closePath(); x.fill(); x.fillStyle = dag ? '#fff' : '#cfd8e0'; x.beginPath(); x.ellipse(lx, ly - H * .72, b * .95, b * .34, 0, Math.PI, 0); x.fill(); x.restore();
}
// Lyktetenneren leser mens han venter på neste minutt
function bok(x, sk, k, p, y, t) { if (!p.ro) return; const [u, v] = sk(p.x, y), s = p.s * k * .95, a = u + .2 * s, b = v - .56 * s, bl = Math.max(0, Math.sin(t * .55) - .93) / .07; x.save(); x.lineJoin = 'round'; x.fillStyle = '#f4ead2'; x.strokeStyle = '#7a3b2a'; x.lineWidth = Math.max(1, .03 * s); x.beginPath(); x.moveTo(a, b + .05 * s); x.lineTo(a - .13 * s, b - .02 * s); x.lineTo(a - .13 * s, b - .16 * s); x.lineTo(a, b - .09 * s); x.lineTo(a + .13 * s, b - .16 * s); x.lineTo(a + .13 * s, b - .02 * s); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.moveTo(a, b + .05 * s); x.lineTo(a, b - .09 * s); if (bl > 0) { const q = Math.cos(Math.PI * bl) * .13 * s; x.moveTo(a, b + .05 * s); x.lineTo(a + q, b - .05 * s); x.lineTo(a + q, b - .19 * s); x.lineTo(a, b - .09 * s); } x.stroke(); x.restore(); }

// De faste lyktene i dalen din: én for hver hele økt
export const faste = (n, slutt, skilt) => Array.from({ length: Math.min(n, 60) }, (_, i) => { let x = -7 + ((i * .61803 + .31) % 1) * (slutt + 6); const s = skilt.find(s => Math.abs(s - x) < 1.1); if (s !== undefined) x = s + (x < s ? -1.2 : 1.2); return x; });
