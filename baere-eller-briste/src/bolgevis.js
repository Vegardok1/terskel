// Bølgen på skjermen: slå på en ting og se slaget løpe gjennom den, millioner av ganger saktere enn i virkeligheten. Regnestykket ligger i bolge.js.
// Tre deler: slå selv, sett på en last og vent til kreftene har falt til ro, og et kappløp mellom stoffene. Skjermen regner i meter.
import { Bolge, fart } from './bolge.js';
import { MATERIALER } from './materials.js';
import { skala } from './optics.js';
import { World } from './world.js';
import { klang, slag, oktaver } from './tone.js';
import { h } from './ui.js';
import { tall } from './tall.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), NB = '\u00a0', fyll = (e, ...b) => { e.replaceChildren(...b.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return e; }, liten = s => s.replace(/^./, c => c.toLowerCase());
const tusen = v => { const s = String(Math.round(v)); return s.length < 5 ? s : s.replace(/\B(?=(\d{3})+$)/g, NB); }, rund = v => +v.toPrecision(2), tidtekst = s => { const u = s * 1e6; return u < 9950 ? `${u < 10 ? tall(u, 2) : tusen(u)}${NB}µs` : `${tall(s * 1e3, 2)}${NB}ms`; };
const bue = (x, y, a, b, n = 64, v0 = 0, v1 = 2 * Math.PI) => Array.from({ length: n + (v1 - v0 < 6.28 ? 1 : 0) }, (_, i) => { const v = v0 + (v1 - v0) * i / n; return [x + a * Math.cos(v), y + b * Math.sin(v)]; }), rekt = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
export const FORMER = {
  plate: ['Plate', () => [rekt(0, 0, .4, .24)]], oval: ['Oval', () => [bue(.2, .125, .2, .125)]], hull: ['Hull', () => [rekt(0, 0, .4, .24), bue(.23, .12, .05, .05).reverse()]],
  ring: ['Ring', () => [bue(.13, .13, .13, .13), bue(.13, .13, .07, .07).reverse()]], krok: ['Krok', () => [[...bue(.13, .13, .13, .13, 48, .62, 5.66), ...bue(.13, .13, .068, .068, 40, .62, 5.66).reverse()]]], hjerte: ['Hjerte', () => [Array.from({ length: 60 }, (_, i) => { const t = i / 60 * 2 * Math.PI, s = .0085; return [.14 + 16 * s * Math.sin(t) ** 3, .145 + s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }).reverse()]],
};
// Det som står på to støtter: [navn, ringer, støttene]
export const BRUER = {
  bjelke: ['Bjelke', () => [rekt(0, 0, .44, .08)], [[.035, 0, 1], [.405, 0]]], bue: ['Bue', () => [[...bue(.22, 0, .22, .2, 48, 0, Math.PI), ...bue(.22, 0, .15, .135, 48, 0, Math.PI).reverse()]], [[.035, 0, 1], [.405, 0, 1]]],
  port: ['Port', () => [[[0, 0], [.06, 0], [.06, .16], [.34, .16], [.34, 0], [.4, 0], [.4, .23], [0, .23]]], [[.03, 0, 1], [.37, 0, 1]]],
};
const LOP = ['staal', 'glass', 'gran', 'betong', 'akryl', 'gummi'], STOFF = ['glass', 'staal', 'akryl', 'gran', 'betong', 'is'];
const boks = R => { const X = R.flat().map(p => p[0]), Y = R.flat().map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };

export class Bolgespill {
  constructor(app, d = null) {
    const l = app.innst?.bolge || {}; Object.assign(this, { app, bane: true, bolge: true, mat: 'akryl', hva: 'slaa', form: 'plate', bru: 'bjelke', vis: l.vis === 'strekk' ? 'strekk' : 'lys', egen: this._vask(l.egen), stoff: STOFF.includes(l.stoff) ? l.stoff : 'glass', peker: null, strek: null, tegner: false, pause: false, tipp: null, melding: '', hard: false });
    if (d?.R) { const [a, b, p, q] = boks(d.R), s = .4 / Math.max(p - a, q - b); this.fremmed = { R: d.R.map(r => r.map(([u, v]) => [(u - a) * s, (v - b) * s])), mat: MATERIALER[d.mat] ? d.mat : 'glass', skala: 1 / s }; this.form = 'fremmed'; this.stoff = this.fremmed.mat; } this.ny();
  }
  _vask(R) { try { const p = R?.[0]; return Array.isArray(p) && p.length > 5 && p.length < 400 && p.every(q => q.length === 2 && q.every(Number.isFinite)) ? [p] : null; } catch { return null; } }
  get m() { return MATERIALER[this.stoff]; }
  get sprott() { return !this.m.fy && this.hva === 'slaa' && ['glass', 'is', 'betong', 'akryl', 'pepperkake', 'pla'].includes(this.stoff); }
  get skala() { return this.form === 'fremmed' && this.hva === 'slaa' ? this.fremmed.skala : 1; }
  get lop() { return this.hva === 'lop'; }
  _ringer() { return this.hva === 'last' ? BRUER[this.bru][1]() : this.form === 'egen' && this.egen ? this.egen : this.form === 'fremmed' ? this.fremmed.R : (FORMER[this.form] || FORMER.plate)[1](); }

  // ---------- bygg rutenettet ----------
  ny() {
    const liten_ = this.app.smal || (globalThis.matchMedia?.('(pointer: coarse)').matches), ruter = liten_ ? 170 : 230; this.ferdig = false; this.fram = 0; this.t0 = 0; this.melding = ''; this.kule = null; this.ut = null; this.mest = 0; this.rolig = 0; this.gaar = false;
    if (this.lop) { const H = .085, G = .032; this.stenger = LOP.map((id, i) => ({ id, m: MATERIALER[id], y: (LOP.length - 1 - i) * (H + G), h: H, fram: 0 })); this.flater = this.stenger.map(s => ({ R: [rekt(0, s.y, 1, s.y + s.h)], m: s.m })); this.boks = [0, 0, 1, (LOP.length - 1) * (H + G) + H]; this.B = new Bolge(this.flater, this.boks, { ruter: liten_ ? 200 : 260 }); this.lengde = 1; }
    else { const R = this._ringer(); this.R = R; this.boks = boks(R); this.flater = [{ R, m: this.m }]; const S = this.hva === 'last' ? BRUER[this.bru][2].map(([x, y, holder]) => ({ x, y, b: .022, holder })) : []; this.stotter = S; this.B = new Bolge(this.flater, this.boks, { ruter, stotter: S }); this.lengde = Math.max(this.boks[2] - this.boks[0], this.boks[3] - this.boks[1]); }
    this._kart(); this.bilde = null; this._klang = null; this.tempo = this.lengde / fart(this.lop ? MATERIALER.staal : this.m).rask / 2.6; // så mange sekunder i virkeligheten per sekund her
  }
  // Rutene i kanten av lufta får verdien til naboen innenfor, så fargen går helt ut til kanten
  _kart() { const { W, H, inne } = this.B, L = []; for (let j = 2; j < H - 2; j++) for (let i = 2; i < W - 2; i++) { const k = j * W + i; if (inne[k]) continue; let b = 0, bd = 9; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (inne[k + q * W + p] && p * p + q * q < bd) { bd = p * p + q * q; b = k + q * W + p; } if (b) L.push(k, b); } this.kant = Int32Array.from(L); this.P = new Float32Array(this.B.n); this.Q = new Float32Array(this.B.n); this.fl = new Float32Array(this.B.n).fill(1); if (this.lop) for (let k = 0; k < this.B.n; k++) { const e = inne[k]; if (e) this.fl[k] = 1; } }

  // ---------- slaget ----------
  // Nærmeste sted på kanten, og retningen rett inn
  _kanten(x, y) { let b = null, bd = Infinity; for (const r of this.R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, c] = r[j], [p, q] = r[i], dx = p - a, dy = q - c, L = dx * dx + dy * dy || 1, t = klem(((x - a) * dx + (y - c) * dy) / L, 0, 1), X = a + dx * t, Y = c + dy * t, d = Math.hypot(X - x, Y - y); if (d < bd) { bd = d; const l = Math.sqrt(L); b = { x: X, y: Y, nx: -dy / l, ny: dx / l, d }; } } if (b && !this._inne(b.x + b.nx * 2e-3, b.y + b.ny * 2e-3)) { b.nx = -b.nx; b.ny = -b.ny; } return b; }
  _inne(x, y) { const { B } = this, k = B.rute(x, y); return x > B.x0 && y > B.y0 && x < B.x0 + B.W * B.d && y < B.y0 + B.H * B.d && !!B.inne[k]; }
  _maal(x, y, e = 0) { if (this.lop) return null; const k = this._kanten(x, y), inne = this._inne(x, y); if (!k || (!inne && k.d > .05 + e)) return null; if (this.hva === 'last') return k.ny < -.3 ? k : { ...k, feil: true }; return inne && k.d > .024 + e ? { x, y, smell: true, d: 0 } : k; }
  slaa(q) {
    const { app, B } = this; if (!q) return; if (q.feil) { app.ui.si('Sett lasten oppå, så den presser nedover.', 3000); return; } if (this.hva === 'last') { this.ny(); this._last(q); return; }
    if (this.ferdig || !this.gaar) { this._null(); } const E = this.B; this.styrke = 1; E.slaa({ x: q.x, y: q.y, rx: q.nx, ry: q.ny, F: 1, smell: q.smell }); this.sist = { ...q, t: E.tid }; this.gaar = true; this.ferdig = false; this.pause = false; this.sist.hard = this.hard && this.sprott && !q.smell; this.foerBrudd = E.biter.length; this.bak = 0; this.kule = { ...q, a: 0 }; this.antall = (this.antall || 0) + 1; this._prove(q); this._lyd(q); this._tekst(); app.rordBilde(400);
  }
  // Det første slaget kommer av seg selv, så du ser hva dette er
  forste() { if (this.app.heng !== this || this.sist || this.app.ro || this.hva !== 'slaa' || this.tegner) return; const [a, b, , d] = this.boks; this.slaa(this._kanten(a, (b + d) / 2)); this._knapper(); }
  _null() { const { B } = this; this._knust = 0; B.dor = []; for (const f of ['vx', 'vy', 'sx', 'sy', 't']) B[f].fill(0); B.slag = []; B.tid = 0; B.demp = 0; this.mest = 0; this.fram = 0; this.rolig = 0; this.antall = 0; }
  // Punktet lengst unna, der vi hører etter når slaget kommer fram
  _prove(q) { const { B } = this; let b = 0, bd = 0; for (let j = 2; j < B.H; j += 2) for (let i = 2; i < B.W; i += 2) { const k = j * B.W + i; if (!B.inne[k]) continue; const d = Math.hypot(B.x0 + (i + .5) * B.d - q.x, B.y0 + (j + .5) * B.d - q.y); if (d > bd) { bd = d; b = k; } } this.prove = { k: b, d: bd, t: B.tid }; this.fram = 0; this.topp = 0; }
  _last(q) { const { B, app } = this, c = fart(this.m).rask; B.slaa({ x: q.x, y: q.y, rx: 0, ry: -1, F: 1, holder: true, varer: .5 * this.lengde / c, r: 3 }); this.sist = q; this.gaar = true; this.pause = false; this.ferdig = false; this.kule = { x: q.x, y: q.y, nx: 0, ny: -1, a: 0, staar: true }; this.merket = [0, 0]; this._lyd(q); this._tekst(); app.rordBilde(400); }
  start() { if (!this.lop) return; this.ny(); const { B } = this, c = fart(MATERIALER.staal).rask; for (const s of this.stenger) { const n = 5; for (let i = 0; i < n; i++) B.slaa({ x: 0, y: s.y + s.h * (i + .5) / n, rx: 1, ry: 0, F: 1 / n, varer: 26 * B.d / c }); s.k = B.rute(.985, s.y + s.h / 2); s.topp = 0; } this.gaar = true; this.pause = false; this.plass = 0; this.app.lyd.start(); this.app.lyd.klikk('last'); this.panel(); this.app.rordBilde(400); }
  // Tonen tingen har når den er ferdig med å riste. Den regnes ut én gang per form og stoff
  _lyd(q) { const { app } = this, { lyd } = app; lyd.start(); try { if (!this._klang) { const w = new World({ bredde: .6, t: .012, mat: this.stoff }), t = w.add({ type: 'del', flate: this.R, mat: this.stoff, dyn: true }); this._klang = { w, t, k: klang(w, t) }; } const { w, t, k } = this._klang; if (!k?.hz.length) throw new Error('ingen tone'); const p = w._lok(t, [q.x, q.y]); lyd.klinge(k.hz, k.tau, slag(t, k, p[0], p[1]), { okt: oktaver(k.hz[0]), niva: this.hva === 'last' ? .3 : .55, pan: klem((q.x - this.boks[0]) / this.lengde - .5, -.5, .5) }); } catch { lyd.klikk('sett'); } }

  // ---------- tida ----------
  kjor() { if (this.lop && !this.gaar) { this.start(); return; } if (!this.gaar) { this.el?.kn.querySelector('.hoved')?.click(); return; } this.pause = !this.pause; this._knapper(); this.app.rordBilde(200); }
  steg(dt) {
    const { app, B } = this; if (this.kule && this.kule.a < 1) { this.kule.a = Math.min(1, this.kule.a + dt * (app.ro ? 20 : 2.4)); if (!this.gaar) return true; } if (!this.gaar || this.pause) return false; const lang = Math.min(90, dt * 700); dt = Math.min(dt, .12);
    let f = 1; const c = fart(this.lop ? MATERIALER.staal : this.m).rask, T = this.lengde / c; if (this.hva === 'last') { const u = B.tid / T; f = u < 1.6 ? 1 : Math.min(60, 1.6 ** ((u - 1.6) * .9)); B.demp = klem((u - 3) * .1, 0, 1.1) / T; } else if (this.lop) f = this.plass >= 4 ? 2.4 : 1; else B.demp = klem((B.tid - this.sist.t) / T - 2.5, 0, 12) * .16 / T;
    const n = Math.max(1, Math.round(this.tempo * f * dt / B.dt)), t0 = performance.now(), grense = Math.max(lang, this.hva === 'last' && f > 2 ? 14 : 11); /* går bildene sakte, får regningen mer av tida */ let i = 0; while (i < n) { const p = Math.min(n - i, 4); B.gaa(p); i += p; this._hor(); if (this.sist?.hard && B.tid - this.sist.t < 2.2 * T) this._knus(); if (performance.now() - t0 > grense) break; } this.bilde = null; this._slutt(T); this._tall(); return this.gaar;
  }
  // Et hardt slag knuser stoffet der det treffer. Så går trykket tvers gjennom, snur i den andre kanten og blir til strekk, og da ryker det der også
  _knus() { const { B, sist: q } = this, n = B.knus(.14 / B.d / 13); if (!n) return; if (!this._knust || B.tid - this._knust > .12 * this.lengde / fart(this.m).rask) this._brudd(B.biter.at(-1)[0], .4); this._knust = B.tid; if (!this.bak) { let m = 0; for (const [x, y] of B.biter.slice(-n)) { const f = (x - q.x) * q.nx + (y - q.y) * q.ny, k = this._kanten(x, y); if (f > .45 * this._tvers(q) && k.d < .035) m++; } if (m > 1) { this.bak = B.tid - q.t; this._brudd(q.x, 1); this._tekst(); } } }
  _brudd(x, stor) { this.app.lyd.hendelse?.({ type: 'brudd', mat: this.m, x, kraft: 1800 * stor, del: { areal: .006 * stor, t: .01 }, sti: [[0, 0], [.05, 0]] }, { bredde: .6, handkraft: 1800 }); }
  // Hvor tykk tingen er rett innover fra der du slo
  _tvers(q) { let d = .004; while (d < .6 && this._inne(q.x + q.nx * d, q.y + q.ny * d)) d += .004; return d; }
  // Når kommer det fram? Vi ser etter den første tydelige farten i punktet lengst unna
  _hor() {
    const { B } = this; if (this.lop) { for (const s of this.stenger) if (!s.fram) { const v = Math.abs(B.vx[s.k]) * s.m.rho * fart(s.m).stang; s.topp = Math.max(s.topp, v); if (v > .2 / s.h) { s.fram = B.tid; s.nr = ++this.plass; const hz = [880, 784, 659, 523, 392, 220][s.nr - 1]; this.app.lyd.klinge([hz, hz * 2.76], [1.1, .4], [1, .3], { niva: .4 }); this._liste(); } } return; }
    if (this.hva === 'last') { B.fast.forEach((s, i) => { if (!this.merket[i] && Math.abs(s.F) > .02) { this.merket[i] = B.tid; if (!this.merket[1 - i]) { this.app.lyd.klikk('ledd'); this._tekst(); } } }); return; }
    const p = this.prove; if (!this.fram && p) { const v = Math.hypot(B.vx[p.k], B.vy[p.k]) * this.m.rho * fart(this.m).rask; if (v > .5) { this.fram = B.tid - p.t; this._tekst(); } }
  }
  _slutt(T) {
    const { B } = this; if (this.hva === 'last') { const s = B.fast.reduce((q, f) => q + f.F, 0); this.rolig = Math.abs(s - 1) < .012 && B.tid > 12 * T ? this.rolig + 1 : 0; if (this.rolig > 25 || B.tid > 160 * T) { this.gaar = false; this.ferdig = true; this.app.lyd.klikk('klar'); this._tekst(); this._knapper(); } return; }
    if (this.lop) { if (this.plass >= 5) { this.gaar = false; this.ferdig = true; this.panel(); } return; }
    if (B.tid - this.sist.t > 14 * T) { this.gaar = false; this.ferdig = true; this._null(); this.bilde = null; this._tekst(); this._knapper(); }
  }

  // ---------- pekeren ----------
  ned(x, y, e) { if (this.lop) { if (!this.gaar) { const s = this.stenger.find(s => y > s.y - .03 && y < s.y + s.h + .03 && x > -.4 && x < 1.1); if (s && !this.ferdig) this.gjett(s.id); } return; } if (this.tegner) { this.strek = [[x, y]]; this.drar = true; return; } this.peker = this._maal(x, y, Math.max(0, e - .012)); this.trykket = this.peker; this.drar = true; this.app.rordBilde(100); }
  flytt(x, y) { if (this.strek) { const [a, b] = this.strek.at(-1); if (Math.hypot(x - a, y - b) > .004) this.strek.push([x, y]); this.app.rordBilde(80); return; } if (this.trykket) { this.peker = this.trykket = this._maal(x, y); this.app.rordBilde(80); } }
  opp() { this.drar = null; if (this.strek) { this._ferdigstrek(); return 'slapp'; } const q = this.trykket; this.trykket = null; if (this.app.coarse || !matchMedia('(hover: hover)').matches) this.peker = null; if (q) this.slaa(q); return 'slapp'; }
  avbryt() { this.trykket = this.drar = this.strek = null; } treff(x, y) { return this.tegner || this._maal(x, y) ? 'ting' : null; } sveve(x, y) { const q = this.lop || this.tegner ? null : this._maal(x, y); if (q || this.peker) { this.peker = q; this.app.rordBilde(60); } }
  escape() { if (this.tegner) { this.tegner = false; this.strek = null; this.panel(); this.app.rordBilde(200); return true; } return false; }
  angre() {} gjorom() {}
  tegnSelv() { this.tegner = true; this.gaar = false; this.panel(); this.app.rordBilde(200); }
  _ferdigstrek() {
    const S = this.strek; this.strek = null; let R = S.filter((_, i) => i % Math.max(1, Math.floor(S.length / 140)) === 0); const [x0, y0, x1, y1] = boks([R]), L = Math.max(x1 - x0, y1 - y0); let A = 0; R.forEach(([a, b], i) => { const [p, q] = R[(i + 1) % R.length]; A += a * q - p * b; }); if (R.length < 8 || L < .05 || Math.abs(A) / 2 < .03 * L * L) { this.app.ui.si('Tegn hele omrisset i én strek, og litt større.', 3500); this.app.rordBilde(100); return; }
    for (let r = 0; r < 2; r++) R = R.flatMap((p, i) => { const q = R[(i + 1) % R.length]; return [[p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]]; }); while (R.length > 180) R = R.filter((_, i) => i % 2); const s = .4 / L; this.egen = [R.map(([a, b]) => [+((a - x0) * s).toFixed(4), +((b - y0) * s).toFixed(4)])]; this.tegner = false; this.form = 'egen'; this.lagre(); this.app.lyd.klikk('sett'); this._bytt();
  }
  _bytt() { this.ny(); this.panel(); this.ramm(); }
  lagre() { this.app.settInnst({ bolge: { stoff: this.stoff, vis: this.vis, ...(this.egen && { egen: this.egen }) } }); }
  gjett(id) { if (this.gaar || this.ferdig) return; this.tipp = id; this.start(); }

  // ---------- kameraet ----------
  ramme() { if (this.lop) return [-.3, -.05, 1.12, this.boks[3] + .1]; const [a, b, c, d] = this.boks, m = .05; return [a - m, b - (this.hva === 'last' ? .075 : m), c + m, d + (this.hva === 'last' ? .1 : m)]; }
  kanter(w, H, smal) { const e = this.app.ui.hengB; return H <= 480 && w >= 560 ? [10, 54, 310, 10] : smal ? [8, 62, 8, (e?.offsetHeight || 320) + 8] : [40, 96, 428, 60]; }
  ramm() { this.app.ramme = this.ramme(); this.app._flyttet = false; this.app.tilpass(true); this.app.rordBilde(500); }
  av() { this.app.ui.hengB?.remove(); this.app.ui.hengB = null; this.el = null; document.body.classList.remove('henger', 'bolger'); }

  // ---------- bildet ----------
  // Tabell fra bølger i utakt til farge, som fire byte i ett tall
  _tabell(lys, strekk) { const id = `${lys}|${strekk}`; if (this._tab?.id === id) return this._tab; const n = 1024, u = new Uint32Array(n), o = { visning: strekk ? 'strekk' : 'lys', tema: lys ? 'lys' : 'mork', filter: lys ? 1 : 0 }, g = lys ? [0, 0, 0] : [.062, .078, .088]; for (let i = 0; i < n; i++) { const v = strekk ? i / (n - 1) * 2 - 1 : i / (n - 1), c = skala(v, o, 6).map((q, k) => klem(strekk ? q : g[k] + (1 - g[k]) * q, 0, 1)); u[i] = 255 << 24 | Math.round(c[2] * 255) << 16 | Math.round(c[1] * 255) << 8 | Math.round(c[0] * 255); } return (this._tab = { id, u, n }); }
  _mal(lys) {
    const { B, P, Q, kant } = this, { W, H, inne, sx, sy, t } = B, strekk = this.vis === 'strekk', G = this.lop ? (strekk ? 24 : 48) : this.hva === 'last' ? 30 : (strekk ? 46 : 95) * (this.sist?.smell ? .8 : this.sist?.hard ? 1.7 : 1), s = B.d * G / 3.2; // slik at et vanlig slag gir to til tre runder med farger
    for (let j = 1; j < H - 1; j++) for (let k = j * W + 1, e = k + W - 2; k < e; k++) if (inne[k]) { if (strekk) P[k] = (sx[k] + sy[k]) * s; else { P[k] = (sx[k] - sy[k]) * s; Q[k] = (t[k] + t[k - 1] + t[k - W] + t[k - W - 1]) * .5 * s; } } for (let i = 0; i < kant.length; i += 2) { P[kant[i]] = P[kant[i + 1]]; Q[kant[i]] = Q[kant[i + 1]]; }
    const u = this.app.smal ? 2 : 3, w = W * u, h_ = H * u; if (!this.C || this.C.width !== w || this.C.height !== h_) { this.C = document.createElement('canvas'); this.C.width = w; this.C.height = h_; this.D = this.C.getContext('2d').createImageData(w, h_); this.U = new Uint32Array(this.D.data.buffer); this.C2 = document.createElement('canvas'); this.C2.width = Math.ceil(W / 3); this.C2.height = Math.ceil(H / 3); }
    const { u: tab, n } = this._tabell(lys, strekk), U = this.U, iu = 1 / u, nm = n - 1; for (let y = 0; y < h_; y++) { const fy = (h_ - 1 - y + .5) * iu - .5, j = klem(Math.floor(fy), 0, H - 2), b = fy - j; for (let x = 0, o = y * w; x < w; x++, o++) { const fx = (x + .5) * iu - .5, i = klem(Math.floor(fx), 0, W - 2), a = fx - i, k = j * W + i, a1 = 1 - a, b1 = 1 - b, p = (P[k] * a1 + P[k + 1] * a) * b1 + (P[k + W] * a1 + P[k + W + 1] * a) * b; let v; if (strekk) v = .5 + .5 * p; else { const q = (Q[k] * a1 + Q[k + 1] * a) * b1 + (Q[k + W] * a1 + Q[k + W + 1] * a) * b; v = Math.sqrt(p * p + q * q) * .5; } U[o] = tab[v <= 0 ? 0 : v >= 1 ? nm : v * nm | 0]; } }
    this.C.getContext('2d').putImageData(this.D, 0, 0); if (!lys) { const g = this.C2.getContext('2d'); g.clearRect(0, 0, this.C2.width, this.C2.height); g.drawImage(this.C, 0, 0, this.C2.width, this.C2.height); } this.bilde = lys ? 'l' : 'm';
  }
  _sti(x, sk) { x.beginPath(); for (const { R } of this.flater) for (const r of R) { r.forEach((p, i) => { const q = sk(...p); if (i) x.lineTo(...q); else x.moveTo(...q); }); x.closePath(); } }
  tegn(x, sk, k, F, _f, lys) {
    this._lys = lys; const { B } = this, mono = (t, v = 600) => { x.font = `${v} ${t}px "Martian Mono", ui-monospace, monospace`; }, skrift = (t, v = 600) => { x.font = `${v} ${t}px "Schibsted Grotesk", sans-serif`; }; if (this.bilde !== (lys ? 'l' : 'm')) this._mal(lys);
    x.save(); x.lineJoin = x.lineCap = 'round'; const [X, Y] = sk(B.x0, B.y0 + B.H * B.d), w = B.W * B.d * k, h_ = B.H * B.d * k; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (this.tegner) x.globalAlpha = .12; x.save(); this._sti(x, sk); x.clip('evenodd'); x.drawImage(this.C, X, Y, w, h_); x.restore(); this._sti(x, sk); x.strokeStyle = lys ? 'rgb(40 33 22 / .75)' : 'rgb(243 236 223 / .6)'; x.lineWidth = 1.5; x.stroke(); if (!lys && !this.tegner) { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .3; this._sti(x, sk); x.clip('evenodd'); x.drawImage(this.C2, X, Y, w, h_); x.restore(); } x.globalAlpha = 1; if (B.biter.length) { const l = B.d * k * .95; x.beginPath(); for (const [a, b, v] of B.biter) { const [X, Y] = sk(a, b), c = Math.cos(v) * l, s = Math.sin(v) * l; x.moveTo(X - c, Y + s); x.lineTo(X + c, Y - s); } x.strokeStyle = lys ? 'rgb(255 255 255 / .95)' : 'rgb(8 7 6 / .9)'; x.lineWidth = Math.max(2, l * .62); x.stroke(); x.strokeStyle = lys ? 'rgb(20 16 10 / .9)' : 'rgb(255 250 240 / .95)'; x.lineWidth = Math.max(.8, l * .24); x.stroke(); }
    if (this.form === 'oval' && this.hva === 'slaa' && !this.tegner) for (const s of [-1, 1]) { const [X, Y] = sk(.2 + s * Math.sqrt(.2 ** 2 - .125 ** 2), .125); x.beginPath(); x.arc(X, Y, 4, 0, 7); x.strokeStyle = F.na; x.lineWidth = 1.8; x.stroke(); }
    if (this.hva === 'last' && !this.lop) this._stottene(x, sk, k, F, mono); if (this.lop) this._lop(x, sk, k, F, mono, skrift, lys); if (this.tegner) { if (this.strek?.length > 1) { x.beginPath(); this.strek.forEach((p, i) => { const q = sk(...p); if (i) x.lineTo(...q); else x.moveTo(...q); }); x.strokeStyle = F.na; x.lineWidth = 3; x.stroke(); } }
    else if (!this.lop) { this._kula(x, sk, k, F, lys); if (!this.gaar && !this.app.smal) this._hint(x, sk, F, skrift); } x.restore();
  }
  _hint(x, sk, F, skrift) { if (this.antall || (this.hva === 'last' && this.ferdig)) return; const [a, b] = sk((this.boks[0] + this.boks[2]) / 2, this.hva === 'last' ? this.boks[3] : this.boks[1]); skrift(15, 500); x.fillStyle = F.dempet; x.textAlign = 'center'; x.textBaseline = 'top'; if (this.hva === 'slaa') x.fillText(this.form === 'oval' ? 'Lag et smell i den ene ringen. Det samler seg i den andre' : 'Trykk på kanten for å slå, eller midt inni for et smell', a, b + 24); else { x.textBaseline = 'bottom'; x.fillText('Trykk oppå for å sette på en last', a, b - 24); } }
  // Stålkula som slår, eller loddet som blir stående
  _kula(x, sk, k, F, lys) {
    const r = klem(.013 * k, 8, 15), tegn = (X, Y, a = 1, fyllt = true) => { x.globalAlpha = a; x.beginPath(); x.arc(X, Y, r, 0, 7); if (fyllt) { const g = x.createRadialGradient(X - r * .35, Y - r * .4, r * .1, X, Y, r); g.addColorStop(0, lys ? '#ffffff' : '#f4f6f8'); g.addColorStop(.5, lys ? '#b9c0c6' : '#99a2aa'); g.addColorStop(1, lys ? '#6d757c' : '#4a5158'); x.fillStyle = g; x.fill(); } else { x.strokeStyle = F.na; x.lineWidth = 1.8; x.stroke(); } x.globalAlpha = 1; }, p = this.peker, q = this.kule;
    if (q && q.smell && q.a < 1) { const [X, Y] = sk(q.x, q.y); x.globalAlpha = 1 - q.a; x.beginPath(); x.arc(X, Y, 4 + 16 * q.a, 0, 7); x.strokeStyle = F.na; x.lineWidth = 2; x.stroke(); x.globalAlpha = 1; } else if (q && !q.smell && (q.a < 1 || q.staar)) { const [X, Y] = sk(q.x, q.y), d = q.staar ? 0 : q.a * q.a * 60; if (q.staar) { x.strokeStyle = F.na; x.fillStyle = F.na; x.lineWidth = 3; x.beginPath(); x.moveTo(X, Y - 46); x.lineTo(X, Y - 10); x.stroke(); x.beginPath(); x.moveTo(X - 7, Y - 13); x.lineTo(X + 7, Y - 13); x.lineTo(X, Y - 1); x.fill(); } else tegn(X - q.nx * (r + 1 + d), Y + q.ny * (r + 1 + d), 1 - q.a); }
    if (p && !p.feil) { const [X, Y] = sk(p.x, p.y); if (p.smell) { x.strokeStyle = F.na; x.lineWidth = 1.8; for (let i = 0; i < 8; i++) { const v = i * Math.PI / 4; x.beginPath(); x.moveTo(X + 5 * Math.cos(v), Y + 5 * Math.sin(v)); x.lineTo(X + 10 * Math.cos(v), Y + 10 * Math.sin(v)); x.stroke(); } } else if (this.hva === 'last') { x.globalAlpha = .6; x.strokeStyle = F.na; x.lineWidth = 2.5; x.beginPath(); x.moveTo(X, Y - 40); x.lineTo(X, Y - 3); x.moveTo(X - 6, Y - 10); x.lineTo(X, Y - 3); x.lineTo(X + 6, Y - 10); x.stroke(); x.globalAlpha = 1; } else { tegn(X - p.nx * (r + 7), Y + p.ny * (r + 7), .95); } }
  }
  _stottene(x, sk, k, F, mono) { const S = this.B.fast; this.stotter.forEach((s, i) => { const [X, Y] = sk(s.x, s.y), b = s.b * k / 2 + 5; x.fillStyle = F.svak; x.beginPath(); x.moveTo(X - b * .55, Y + 1); x.lineTo(X + b * .55, Y + 1); x.lineTo(X + b, Y + 20); x.lineTo(X - b, Y + 20); x.closePath(); x.fill(); if (!this.gaar && !this.ferdig) return; const v = this.ferdig ? S[i].F : S[i].sum; mono(15, 650); x.textAlign = 'center'; x.textBaseline = 'top'; x.fillStyle = this.merket?.[i] ? F.na : F.dempet; x.fillText(`${Math.round(v * 100)}${NB}%`, X, Y + 27); }); }
  _lop(x, sk, k, F, mono, skrift, lys) { const smal = this.app.smal; for (const s of this.stenger) { const [X, Y] = sk(0, s.y + s.h / 2), [X2] = sk(1, 0), g = s.id === this.tipp; skrift(smal ? 13 : 16, g ? 750 : 600); x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillStyle = g ? F.na : F.tekst; x.fillText(s.m.navn, X - 14, Y); if (s.fram) { x.fillStyle = F.na; x.beginPath(); x.arc(X2 + (smal ? 9 : 16), Y, smal ? 8 : 12, 0, 7); x.fill(); mono(smal ? 10 : 13, 700); x.fillStyle = lys ? '#fff' : '#14110c'; x.textAlign = 'center'; x.fillText(String(s.nr), X2 + (smal ? 9 : 16), Y + .5); } } }

  // ---------- panelet ----------
  panel() {
    const { app } = this, ui = app.ui; document.body.classList.add('henger', 'bolger'); const ny = !ui.hengB || !this.el || !document.body.contains(ui.hengB), e = this.el ||= {}; if (ny) { ui.hengB?.remove(); ui.rot.append(ui.hengB = h('section#bolgepanel', { 'aria-label': 'Bølgen' })); new ResizeObserver(() => { if (app.heng === this && app.smal && ui.hengB && ui.hengB.offsetHeight !== this._ph) { this._ph = ui.hengB.offsetHeight; if (!app._flyttet) app.tilpass(); } }).observe(ui.hengB); }
    const seg = (navn, L, valgt, fn) => h('div.fagseg', { role: 'group', 'aria-label': navn }, ...L.map(([id, n]) => h('button', { 'data-id': id, 'aria-pressed': String(id === valgt), onclick: () => fn(id) }, n))), former = (L, valgt, fn) => h('div.maler', { role: 'group', 'aria-label': 'Form' }, ...L.map(([id, navn, R]) => h('button', { 'data-id': id, 'aria-pressed': String(id === valgt), 'aria-label': navn, title: navn, onclick: () => fn(id) }, this._ikon(R), h('span', {}, navn))));
    e.klokke = h('b', {}, '0'); e.tall = h('div.bolgeklokke', {}, e.klokke, h('span', {}, 'milliondeler av et sekund')); e.tekst = h('p.fagdom', { role: 'status', 'aria-live': 'polite' }); e.kn = h('div.knapper'); e.liste = null;
    const faner = seg('Hva du vil gjøre', [['slaa', 'Slå'], ['last', 'Sett på en last'], ['lop', 'Kappløp']], this.hva, id => { if (id === this.hva) return; this.hva = id; this.tegner = false; this.tipp = null; this._bytt(); }), stoff = () => h('label.maalfelt', {}, h('span', {}, 'Stoff'), h('select', { 'aria-label': 'Stoff', onchange: q => { this.stoff = q.target.value; this.lagre(); this._bytt(); } }, ...[...new Set([...STOFF, this.stoff])].map(i => h('option', { value: i, selected: i === this.stoff }, MATERIALER[i].navn)))), farger = seg('Farger', [['lys', 'Som glass'], ['strekk', 'Trykk og strekk']], this.vis, id => { this.vis = id; this.bilde = null; this.lagre(); this.panel(); app.rordBilde(200); });
    const F = [...(this.fremmed ? [['fremmed', 'Din', this.fremmed.R]] : []), ...(this.egen ? [['egen', 'Tegnet', this.egen]] : []), ...Object.entries(FORMER).map(([id, [n, R]]) => [id, n, R()])].slice(0, 6); fyll(ui.hengB, h('header', {}, h('h2', {}, 'Bølgen'), h('button.lenke', { onclick: () => app.hengSlutt() }, 'Avslutt')), faner,
      this.lop ? [e.liste = h('div.bolgelop'), e.tekst, app.smal && h('div.snittvei', {}, h('button.lenke', { onclick: () => app.hengSlutt() }, 'Avslutt'))] : [e.tall, e.tekst, former(this.hva === 'last' ? Object.entries(BRUER).map(([id, [n, R]]) => [id, n, R()]) : F, this.hva === 'last' ? this.bru : this.form, id => { if (this.hva === 'last') this.bru = id; else this.form = id; this.tegner = false; this._bytt(); }), this.hva === 'slaa' && h('div.snittvei', {}, h('button.lenke', { onclick: () => this.tegnSelv() }, 'Tegn formen selv'), app.smal && h('button.lenke', { onclick: () => app.hengSlutt() }, 'Avslutt')), h('div.par', {}, stoff(), this.sprott && h('div.maalfelt', {}, h('span', {}, 'Slag'), seg('Hvor hardt', [['', 'Vanlig'], ['1', 'Hardt']], this.hard ? '1' : '', v => { this.hard = !!v; this.panel(); })))], farger, this.vis === 'strekk' && h('p.svak', {}, h('b.trykk', {}, 'Blått'), ' er trykk, og ', h('b.strekk', {}, 'oransje'), ' er strekk.', this.hva === 'slaa' ? ' Når trykket møter en fri kant, snur det og blir til strekk.' : ''), e.kn);
    this._liste(); this._tekst(); this._tall(); this._knapper();
  }
  _ikon(R) { const c = h('canvas', { width: 72, height: 48, 'aria-hidden': 'true' }), x = c.getContext('2d'), [a, b, p, q] = boks(R), k = Math.min(60 / (p - a), 38 / (q - b)); x.fillStyle = this.app.o.tema === 'lys' ? '#1b1813' : '#f3ecdf'; x.beginPath(); for (const r of R) { r.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](36 + (u - (a + p) / 2) * k, 24 - (v - (b + q) / 2) * k)); x.closePath(); } x.fill('evenodd'); return c; }
  _knapper() {
    const e = this.el; if (!e?.kn) return; const { app } = this; if (this.tegner) { fyll(e.kn, h('button.vanlig', { onclick: () => this.escape() }, 'Avbryt')); return; }
    fyll(e.kn, this.gaar ? h('button.vanlig', { onclick: () => this.kjor() }, this.pause ? 'Fortsett' : 'Pause') : this.B.biter.length ? h('button.vanlig', { onclick: () => this._bytt() }, 'Ny og hel') : null, this.lop ? !this.gaar && h('button.hoved', { onclick: () => { if (this.ferdig) { this.tipp = null; this.ny(); this.panel(); app.rordBilde(200); } else this.start(); } }, this.ferdig ? 'En gang til' : 'Slå på alle') : this.hva === 'slaa' ? h('button.hoved', { onclick: () => { const [a, b, , d] = this.boks, q = this._kanten(this.sist && !this.sist.smell ? this.sist.x : a, this.sist && !this.sist.smell ? this.sist.y : (b + d) / 2); this._null(); this.slaa(q); this._knapper(); } }, 'Slå') : h('button.hoved', { onclick: () => { const [a, , c, d] = this.boks, q = this.sist || this._kanten((a + c) / 2, d + .01); this.slaa({ ...q, ny: -1, feil: false }); this._knapper(); } }, this.ferdig || this.gaar ? 'En gang til' : 'Sett på lasten'));
  }
  _tall() { const e = this.el; if (!e?.klokke) return; const u = (this.B.tid - (this.hva === 'slaa' && this.sist && this.gaar ? this.prove?.t || 0 : 0)) * 1e6 * this.skala, v = this.gaar || this.ferdig ? u : 0; e.klokke.textContent = v && v < 9.95 ? tall(v, 2) : tusen(v); }
  _liste() {
    const e = this.el; if (!e?.liste) return; if (!this.gaar && !this.ferdig) { fyll(e.liste, h('p', {}, 'Seks stenger, alle én meter lange, får det samme slaget samtidig. Hvilken kommer slaget først fram i?'), h('div.bolgevalg', {}, ...LOP.map(id => h('button', { onclick: () => this.gjett(id) }, MATERIALER[id].navn)))); return; }
    const L = [...this.stenger].filter(s => s.fram).sort((a, b) => a.nr - b.nr); fyll(e.liste, h('ol.bolgeliste', {}, ...L.map(s => h('li', { class: s.id === this.tipp ? 'tippet' : '' }, h('span', {}, s.m.navn), h('b', {}, tidtekst(s.fram)), h('small', {}, `${tusen(rund(fart(s.m).stang))} m/s`)))));
  }
  _tekst() {
    const e = this.el; if (!e?.tekst) return; const t = this._si(); if (Array.isArray(t)) fyll(e.tekst, ...t); else e.tekst.textContent = t;
  }
  _si() {
    const { m } = this, f = fart(m), cm = v => `${Math.round(v * 100)}${NB}cm`; if (this.tegner) return 'Tegn omrisset i én strek. Slipp når du er rundt.';
    if (this.lop) { if (!this.ferdig) return this.gaar ? '' : ''; const v = this.stenger.find(s => s.nr === 1), g = this.stenger.find(s => s.id === 'gran'), G = MATERIALER.gummi; return `${this.tipp ? (this.tipp === v.id ? 'Riktig! ' : ['staal', 'glass', 'gran'].includes(this.tipp) ? 'Nesten. ' : 'Ikke helt. ') : ''}${v.m.navn} vant, men se på grana: ${g.nr <= 3 ? 'på langs av fibrene er tre nesten like raskt, fordi det er så lett' : 'på langs av fibrene holder tre følge, fordi det er så lett'}. Farten er roten av stivhet delt på tetthet. Gummien er fortsatt på vei. Den trenger ${tidtekst(1 / fart(G).stang)}.`; }
    if (this.hva === 'last') { if (!this.gaar && !this.ferdig) return 'Når du setter noe på en bjelke, merker ikke støttene det med en gang. Trykk oppå, og se.'; const i = this.merket?.findIndex(Boolean), t1 = i >= 0 ? Math.min(...this.merket.filter(Boolean)) : 0; if (this.ferdig) return `Nå har den falt til ro, og støttene bærer hele lasten. Det er dette bildet du ellers ser på bordet. I virkeligheten skjelver den mye lenger. Her er skjelvingen dempet, så du slipper å vente.`; return t1 ? `Etter ${tidtekst(t1)} merket støtten det. Nå løper kreftene fram og tilbake til de er enige.` : 'Støttene vet ikke om lasten ennå.'; }
    if (this.bak) return `Se på baksiden! Trykket gikk tvers gjennom, og ble til strekk da det snudde i kanten. ${m.navn} tåler mye mindre strekk enn trykk, så det røk der også, uten at noe traff det.`;
    if (this.fram) { const v = this.prove.d / this.fram; return `Slaget brukte ${tidtekst(this.fram * this.skala)} på ${cm(this.prove.d * this.skala)}. Det er ${tusen(rund(v))} meter i sekundet, ${v / 343 >= 2 ? `${Math.round(v / 343)} ganger så fort som lyden i luft` : 'omtrent som lyden i luft'}.`; }
    if (this.gaar) return this.sist?.smell ? 'Smellet går ut til alle kanter, og snur når det møter en kant.' : `Først kommer trykket, i ${tusen(rund(f.rask))} m/s. Rett bak kommer skjærbølgen, i ${tusen(rund(f.treg))}.`;
    if (this.app.smal && !this.ferdig) return `${this.form === 'oval' ? 'Lag et smell i den ene ringen. Det samler seg i den andre.' : 'Trykk på kanten for å slå, eller midt inni for et smell.'} ${m.navn} leder slaget i ${tusen(rund(f.rask))} meter i sekundet.`;
    return this.ferdig ? 'Så stille ble det. Slå en gang til, et annet sted.' : `${m.navn} leder et slag i ${tusen(rund(f.rask))} meter i sekundet. Her går det ${tusen(rund(1 / this.tempo / this.skala))} ganger saktere.`;
  }
}
