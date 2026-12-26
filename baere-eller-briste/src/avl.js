// La den utvikle seg: appen lager mange litt forskjellige utgaver av det du har tegnet, slipper alle på én gang, beholder den beste
// og lager nye av den. Endringen er en myk vridning av hele tegningen, som om den var tegnet på gummi. Da henger ledd og deler sammen.
import { World } from './world.js';
import * as G from './geom.js';
const klem = (v, a, b) => Math.max(a, Math.min(b, v)), DT = 1 / 60;

// Hva den skal bli god til. verdi leses når tida er ute, sekunder er hvor lenge hver får prøve seg
export const MAAL = {
  fram: { navn: 'Lengst fram', enhet: 'm', sek: 6, tekst: 'kom lengst til høyre eller venstre' },
  kast: { navn: 'Lengst kast', enhet: 'm', sek: 3.2, tekst: 'kastet lengst' },
  ro: { navn: 'Roligst til sjøs', enhet: '°', sek: 7, lav: true, tekst: 'krenget minst' },
};
const hoved = w => w.ting.filter(t => t.type === 'del' && !t.laast).sort((a, b) => (b.merke === 'kropp') - (a.merke === 'kropp') || b.kg - a.kg)[0];
export const hovedting = (w, maal) => (maal === 'kast' ? w.ting.find(t => t.type === 'kule') : hoved(w));
// Hva passer til det som er tegnet? null: ingenting her kan røre seg av seg selv
export function velgMaal(w) {
  if (w.ting.some(t => t.tann)) return null; const fri = w.ting.some(t => t.type === 'del' && !t.laast && t.dyn); if (!fri) return null;
  if (w.ting.some(t => t.type === 'kule' && !t.laast) && w.ledd.some(l => l.k && l.lengde !== undefined)) return 'kast'; if (w.ledd.some(l => l.fart)) return 'fram'; if (w.hav) return 'ro'; return null;
}

const terning = fro => { let s = (fro * 2654435761 >>> 0) || 1; const r = () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 1831565813 | 0) >>> 0) / 4294967296; r(); r(); return { r, n: () => Math.sqrt(-2 * Math.log(1 - r() * .999999)) * Math.cos(6.283185307 * r()) }; };
// En tegning som rene punkter i verden, uten lokale akser. Den er lett å vri på
export function flat(j) {
  const T = new Map(), V = (o, p) => { const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0); return [o.x + c * p[0] - s * p[1], o.y + s * p[0] + c * p[1]]; };
  const ting = j.ting.map(o => { T.set(o.id, o); return o.flate && o.lokal ? { ...o, lokal: undefined, x: undefined, y: undefined, a: 0, flate: o.flate.map(r => r.map(p => V(o, p))) } : { ...o }; });
  const ledd = j.ledd.map(l => (l.type === 'tau' ? { ...l, pa: T.has(l.ai) ? V(T.get(l.ai), l.la) : l.la, pb: T.has(l.bi) ? V(T.get(l.bi), l.lb) : l.lb } : { ...l })); return { ...j, ting, ledd, penner: (j.penner || []).map(p => ({ ti: p.ti, p: T.has(p.ti) ? V(T.get(p.ti), p.l) : p.l })) };
}
export function bygg(f, lett) {
  const w = new World({ lett, bredde: f.bredde, g: f.g, t: f.t, mat: f.mat, bolt: f.bolt, vist: f.vist, fri: f.fri, utenpaa: f.utenpaa, uvekt: f.uvekt }), M = new Map(); if (f.vind) w.vind = { ...f.vind }; if (f.hav) w.hav = { ...f.hav };
  for (const o of f.ting) { const t = w.add(o.lokal === undefined ? { ...o, x: undefined, y: undefined } : o); if (!t) return null; M.set(o.id, t); if (o.laast) t.laast = 1; if (o.merke) t.merke = o.merke; if (o.uknuselig) t.uknuselig = 1; }
  for (const l of f.ledd) { let n; if (l.type === 'tau') n = w.join({ type: 'tau', a: l.pa, b: l.pb, lengde: l.lengde, k: l.k, demp: l.demp, A: M.get(l.ai) || null, B: M.get(l.bi) || null }); else { const T = [M.get(l.ai), M.get(l.bi)].filter(Boolean); n = w.join({ type: l.type, x: l.x, y: l.y, fart: l.fart, maks: l.maks, ting: T }); } if (!n) return null; if (l.laast) n.laast = 1; }
  for (const p of f.penner) { const t = M.get(p.ti); if (t) w.penner.push({ id: w._id++, t, l: w._lok(t, p.p), sti: [] }); } return w;
}
const kopi = f => ({ ...f, ting: f.ting.map(o => ({ ...o, ...(o.flate && { flate: o.flate.map(r => r.map(p => [...p])) }) })), ledd: f.ledd.map(l => ({ ...l, ...(l.pa && { pa: [...l.pa], pb: [...l.pb] }) })), penner: f.penner.map(p => ({ ...p, p: [...p.p] })) });
const kasse = f => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const o of f.ting) if (o.type === 'del' && !o.laast) for (const p of o.flate[0]) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; };

// Vri tegningen litt. styrke er hvor mye, i forhold til størrelsen. grunn er den du tegnet: den nye får ikke bli mye større eller tyngre enn den
export function muter(f, R, styrke, grunn) {
  const n = kopi(f), b = kasse(f), L = Math.hypot(b[2] - b[0], b[3] - b[1]) || f.bredde, id = new Map(f.ting.map(o => [o.id, o])), los = i => { const o = id.get(i); return !!o && o.type === 'del' && !o.laast; };
  const fast = []; for (const l of f.ledd) if (l.type !== 'tau' && l.type !== undefined && (!los(l.ai) || (l.bi && !los(l.bi)))) fast.push([l.x, l.y]); // det som sitter i veggen, blir der
  const P = f.ledd.flatMap(l => (l.type === 'tau' ? [los(l.ai) && l.pa, los(l.bi) && l.pb].filter(Boolean) : [[l.x, l.y]])), K = Array.from({ length: 1 + Math.floor(R.r() * 3) }, () => { const c = P.length && R.r() < .7 ? P[Math.floor(R.r() * P.length)] : [b[0] + R.r() * (b[2] - b[0]), b[1] + R.r() * (b[3] - b[1])]; return { c, s: L * (.06 + .3 * R.r() ** 2), v: [R.n() * styrke * L, R.n() * styrke * L] }; });
  const D = p => { let x = 0, y = 0; for (const k of K) { const w = Math.exp(-((p[0] - k.c[0]) ** 2 + (p[1] - k.c[1]) ** 2) / (2 * k.s * k.s)); x += w * k.v[0]; y += w * k.v[1]; } for (const q of fast) { const w = 1 - Math.exp(-((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) / (2 * (.05 * L) ** 2)); x *= w; y *= w; } p[0] += x; p[1] += y; };
  for (const o of n.ting) if (o.type === 'del' && !o.laast) o.flate.forEach(r => r.forEach(D)); for (const l of n.ledd) { if (l.type === 'tau') { if (los(l.ai)) D(l.pa); if (los(l.bi)) D(l.pb); if (l.k && !l.laast) { l.k *= Math.exp(R.n() * styrke * 2); l.lengde *= Math.exp(R.n() * styrke); } } else { const q = [l.x, l.y]; D(q); [l.x, l.y] = q; if (l.fart && !l.laast && R.r() < .3) l.fart = klem(Math.abs(l.fart) * Math.exp(R.n() * styrke * 2), .3, 9) * Math.sign(l.fart); } } for (const p of n.penner) if (los(p.ti)) D(p.p);
  // Ingenting får gå under gulvet, og formene skal være hele
  const gulv = Math.max(-Infinity, ...f.ting.filter(o => o.type === 'fast').map(o => Math.max(...o.flate[0].map(p => p[1]))).filter(y => y <= b[1] + .02 * L)); if (Number.isFinite(gulv)) { const m = kasse(n)[1]; if (m < gulv) { const u = gulv - m + 1e-4 * L; for (const o of n.ting) if (o.type === 'del' && !o.laast) for (const r of o.flate) for (const p of r) p[1] += u; for (const l of n.ledd) if (l.type === 'tau') { if (los(l.ai)) l.pa[1] += u; if (los(l.bi)) l.pb[1] += u; } else l.y += u; for (const p of n.penner) p.p[1] += u; } }
  let A = 0, A0 = 0; for (let i = 0; i < n.ting.length; i++) { const o = n.ting[i], g = grunn.ting[i]; if (o.type !== 'del' || o.laast) continue; const a = G.area(o.flate), a0 = G.area(g.flate); if (!(a > .35 * a0 && a < 2.5 * a0) || !helt(o.flate)) return null; A += a; A0 += a0; } const k = kasse(n), k0 = kasse(grunn); if (A > 1.35 * A0 || k[2] - k[0] > 1.6 * (k0[2] - k0[0]) || k[3] - k[1] > 1.6 * (k0[3] - k0[1])) return null; return n;
}
// Krysser omrisset seg selv, er formen ødelagt
function helt(f) { for (const r of f) { const n = r.length; if (n > 60) continue; for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = r[i], b = r[i + 1], c = r[j], d = r[(j + 1) % n], o = (p, q, s) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]); if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return false; } } return true; }

export class Avl {
  constructor(scene, { maal, antall = 10, fro = 7 } = {}) {
    this.maal = maal; this.m = MAAL[maal]; this.R = terning(fro); this.grunn = this.best = flat(scene); this.antall = maal === 'ro' ? 7 : antall; this.gen = 0; this.styrke = .035; this.historie = []; this.rekke = []; /* alle som har vært best, den siste til slutt */ this.uten = 0; this.verdi = null; this._nyKull();
  }
  // Et nytt kull: den beste til nå, og mange barn av den. Den beste er med hver gang, så det aldri blir dårligere
  _nyKull() {
    this.kull = []; const legg = f => { const w = f && bygg(f, true); if (!w) return false; const h = hovedting(w, this.maal); if (!h) return false; this.kull.push({ f, w, h, x0: h.x, a0: h.a, y0: h.y, topp: 0, n: 0, verdi: null }); return true; };
    legg(this.best); for (let i = 0; i < this.antall * 8 && this.kull.length < this.antall; i++) legg(muter(this.best, this.R, this.styrke * (i % 3 === 0 ? 2.2 : 1), this.grunn)); this.steg = 0;
  }
  get tid() { return this.steg * DT; }
  // Regn i høyst ms millisekunder. Alle går like fort. Gir true når et kull er ferdig
  gaa(ms, maks = 40) {
    const t0 = performance.now(), N = Math.round(this.m.sek / DT); for (let r = 0; r < maks; r++) {
      for (const k of this.kull) if (k.n <= this.steg && !k.ute) { k.w.step(DT); k.n++; if (![k.h.x, k.h.y].every(Number.isFinite) || !k.w.ting.includes(k.h)) { k.ute = true; k.verdi = this.m.lav ? 999 : -999; continue; } if (this.maal === 'ro') k.topp = Math.max(k.topp, Math.abs(k.h.a - k.a0) * 57.29578); this._maal(k); }
      if (++this.steg >= N) { this._velg(); return true; } if (performance.now() - t0 > ms) break;
    } return false;
  }
  // Den som leder akkurat nå
  get leder() { let b = null; for (const k of this.kull) if (!k.ute && k.verdi !== null && (!b || (this.m.lav ? k.verdi < b.verdi : k.verdi > b.verdi))) b = k; return b || this.kull[0]; }
  // Løpene er uten spenning. Til slutt prøves vinneren med alt på, og ryker den, tar vi den nest siste
  *prov() { for (let i = this.rekke.length - 1; i >= 0; i--) { const w = bygg(this.rekke[i], false); if (!w) continue; w.budsjett = 1e9; let hel = true; for (let n = 0; n < this.m.sek / DT && hel; n++) { w.step(DT); if (w.drain().some(e => e.type === 'brudd')) hel = false; yield null; } if (hel) { yield this.rekke[i]; return; } } yield false; }
  _maal(k) { if (this.maal === 'fram') { const v = Math.abs(k.h.a - k.a0) > 1.6 ? .2 : 1; /* å velte fram er juks */ k.verdi = Math.abs(k.h.x - k.x0) * v; } else if (this.maal === 'kast') { if (!k.landet) { k.verdi = Math.abs(k.h.x - k.x0); if (this.steg > 20 && k.h.y < k.y0 && k.h.pb.getLinearVelocity().y < 0) k.landet = true; } } else k.verdi = k.topp + (k.h._sjo?.vaat > .97 ? 180 : 0); }
  _velg() {
    const b = (a, c) => (this.m.lav ? a.verdi - c.verdi : c.verdi - a.verdi), S = [...this.kull].sort(b), v = S[0], gammel = this.kull[0].verdi; if (this.verdi0 === undefined) this.verdi0 = gammel; const bedre = this.m.lav ? gammel - v.verdi > 1e-3 * Math.abs(gammel) : v.verdi - gammel > 1e-3 * Math.abs(gammel); this.nytt = bedre; if (bedre) { this.best = v.f; this.rekke.push(v.f); this.uten = 0; } else this.uten++; this.verdi = bedre ? v.verdi : gammel; this.styrke = klem(this.styrke * (bedre ? 1.25 : .82), .006, .09); this.gen++; this.historie.push(this.verdi); this._nyKull();
  }
}
