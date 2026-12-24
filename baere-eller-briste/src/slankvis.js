// Slankingen slik du ser den: formen som vokser fram, med ekte spenningsfarger, vekta som faller, og en prøve i verdenen til slutt.
import { World } from './world.js';
import { Fem, principal } from './fem.js';
import { utnyttelse, hakkfast } from './materials.js';
import * as G from './geom.js';
import { gjorKlar, omriss, kjor } from './slank.js';

const pust = () => new Promise(r => setTimeout(r, 0));
// Samme scene, men med ny form på én del
export function medForm(scene, id, f) { const c = G.centroid(f); return { ...scene, ting: scene.ting.map(o => { if (o.id !== id) return o; const s = Math.sin(o.a || 0), k = Math.cos(o.a || 0); return { ...o, x: o.x + k * c[0] - s * c[1], y: o.y + s * c[0] + k * c[1], flate: G.translate(f, -c[0], -c[1]) }; }) }; }

export class Slanking {
  // scene: World.save()-format. id: delen som skal slankes. melding(tilstand) kalles når noe endrer seg.
  constructor(scene, id, { forstorr = 1, melding = () => {} } = {}) { Object.assign(this, { scene, id, forstorr, melding, trinn: [], nr: -1, fase: 'kjenner', av: false, kg0: 0, kg: 0 }); }
  _til(fase) { this.fase = fase; if (!this.av) this.melding(this); }
  avbryt() { this.av = true; this.stopp?.(); }

  async start() { // gir null når det gikk, ellers en setning om hvorfor ikke
    const w = this.w = World.load(this.scene); w.uknuselig = true; w.budsjett = 1e9; w.forstorr = this.forstorr; for (let i = 0; i < 84; i++) { w.step(1 / 60); if (i % 5 === 4) { await pust(); if (this.av) return null; } } w.drain();
    const t = this.t = w.ting.find(t => t.id === this.id); if (!t) return 'Den falt ut av bildet. Gi den noe å stå på.'; const L = t.laster || [], F = L.reduce((s, l) => s + Math.hypot(l.fx, l.fy), 0) / 2;
    if (L.length < 2 || F < 1.6 * t.kg * (w.g || 0) || !(F > 0)) return 'Den må bære noe først. Legg en last på den, så vet naturen hva den skal beholde.'; if (t.maks > .75) return 'Den er allerede nær grensen. Gjør den kraftigere først, så er det noe å ta av.';
    this.laster = L.map(l => ({ ...l })); this.kg0 = this.kg = t.kg; this.p = gjorKlar(t.flate, this.laster, t, { grense: .5 }); this.verden = Object.create(w); this._vis(t.flate, 1); this._til('vokser');
    let ko = null, gaar = false; const neste = async () => { if (gaar) return; gaar = true; while (ko && !this.av) { const s = ko; ko = null; const f = omriss(s.felt, this.p, t.flate, w.tol); if (f) { try { this._vis(f, s.V); this.trinn.push({ f, kg: this.kg, bruk: this.vis.maks }); this.melding(this); } catch { /* et tynt mellomtrinn gjør ingenting */ } } if (s.ferdig) { this._prov(); break; } await new Promise(r => setTimeout(r, 45)); } gaar = false; };
    this.stopp = kjor(this.p, s => { this.siste = s; ko = s; neste(); }); return null;
  }
  nok() { if (this.fase !== 'vokser') return; this.stopp?.(); this.av = false; this.stoppet = true; this._prov(); } // brukeren sier stopp

  _vis(f, V) { // en utgave av delen med ny form, regnet med de samme lastene
    const t = this.t, m = t.mat, fem = new Fem(f, m.nu, { minTri: 220, maxTri: 620 }), r = fem.solve(this.laster), it = 1 / t.t, iu = 1 / (t.t * m.E); for (let i = 0; i < r.s.length; i++) r.s[i] *= it; for (let i = 0; i < r.u.length; i++) r.u[i] *= iu;
    let maks = 0, mi = 0, um = 0; const s = r.s; for (let i = 0; i < fem.n; i++) { let v = utnyttelse(m, s[3 * i], s[3 * i + 1], s[3 * i + 2]); if (this.laster.some(l => (fem.x[i] - l.x) ** 2 + (fem.y[i] - l.y) ** 2 < (Math.max(l.w, fem.h * .55) * 2.2) ** 2)) v *= .5; if (v > maks) { maks = v; mi = i; } um = Math.max(um, Math.hypot(r.u[2 * i], r.u[2 * i + 1])); } for (const h of fem.hakk) maks = Math.max(maks, principal(s[3 * h.i], s[3 * h.i + 1], s[3 * h.i + 2])[0] * h.k / hakkfast(m, h.rho));
    const g = t._g * this.forstorr, v = Object.create(t); Object.assign(v, { flate: f, fem, s, _s: s, u: r.u, maks, bruk: Math.min(1, maks), maksPunkt: mi, hakket: 0, rev: (this.vis?.rev || t.rev) + 1, ganger: um * g > .05 * t.bbox ? .05 * t.bbox / um : g, areal: G.area(f) }); this.vis = v; this.kg = fem.area * t.t * m.rho; this.V = V;
    Object.defineProperty(this.verden, 'ting', { value: this.w.ting.map(x => (x === t ? v : x)), configurable: true }); this.nr++;
  }

  // Tegningen er én ting, virkeligheten en annen: prøv trinnene i verdenen, letteste først, til ett holder med god margin
  async _prov() {
    this._til('prover'); const T = this.trinn; let i = T.length - 1; for (let n = 0; n < 14 && i > 0; n++) { if (this.av) return; const L = await this._holder(T[i].f); if (L) { T[i].L = L; break; } i = Math.max(0, i - (n < 5 ? 2 : n < 10 ? 4 : 8)); } if (this.av) return; const v = T[i]; if (!v) { this._til('ingen'); return; } if (v.L) this.laster = v.L; this._vis(v.f, 0); this.svar = v; this._til('ferdig');
  }
  async _holder(f) {
    let w; try { w = World.load(medForm(this.scene, this.id, f)); } catch { return false; } w.budsjett = 1e9; const d = w.ting.find(t => t.id === this.id); if (!d || w.ledd.some(l => l.type !== 'tau' && (l.a === d || l.b === d) && !w._b(d, ...w._ver(l.a, l.la)))) return false; /* en bolt har mistet stoffet rundt seg */ const n = w.ting.length, last = w.ting.filter(t => t.type === 'lodd' || t.type === 'kule' || t.type === 'kasse').map(t => [t, t.y]); let verst = 0;
    for (let k = 0; k < 110; k++) { w.step(1 / 60); if (w.drain().some(h => h.type === 'brudd' || h.type === 'ut')) return false; if (k > 60) for (const t of w.ting) if (t.type === 'del') verst = Math.max(verst, t.maks, t.knekk || 0); if (k % 6 === 5) { await pust(); if (this.av) return false; } } const t = w.ting.find(t => t.id === this.id), c = G.centroid(f); if (!(t && w.ting.length === n && verst < .72 && last.every(([t, y]) => Math.abs(t.y - y) < w.bredde * .06))) return false; return t.laster.map(l => ({ ...l, x: l.x + c[0], y: l.y + c[1] })); // de lastene den faktisk fikk
  }
  flateIVerden() { const f = this.svar.f, o = this.scene.ting.find(o => o.id === this.id); return G.transform(f, o.x, o.y, o.a || 0); } // der delen står i byggverket
}
