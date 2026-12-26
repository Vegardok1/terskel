// Kjedereaksjonen: ei kule som setter i gang tretti ting etter hverandre, og en teller som virker på alt du bygger selv.
import * as G from './geom.js';
import { World } from './world.js';
import { ballongkg } from './ballong.js';

const boks = (x0, y0, x1, y1) => G.rect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0);
// ei klokke 11 cm bred når s er 1, med kanten nederst i (x, y). Bolten sitter .078·s over kanten
const KLOKKE = [[-.055, 0], [-.05, .012], [-.04, .02], [-.034, .05], [-.026, .078], [-.012, .092], [.012, .092], [.026, .078], [.034, .05], [.04, .02], [.05, .012], [.055, 0]];
export const klokkeform = (x, y, s) => [KLOKKE.map(([a, b]) => [x + a * s, y + b * s])];
// Hvilke klokker ble truffet nå? Det som lå borti den da tida begynte, teller ikke
export function ringer(w) { const ut = []; for (const t of w.ting) if (t.merke === 'klokke' && t._slaatt > .15 && t._slaatt - (t._ringte ?? 0) > .15) { t._ringte = t._slaatt; ut.push(t); } return ut; }

// ---------- scenen ----------
export function kjedereaksjon() {
  const w = new World({ bredde: 2.4, t: .02, mat: 'gran' }), fast = f => { const t = w.add({ type: 'fast', flate: f }); t.laast = 1; return t; }, del = (f, mat = 'gran', x = {}) => w.add({ type: 'del', flate: f, mat, ...x }), kule = (x, y, r, kg, o = {}) => { const t = w.add({ type: 'kule', x, y, str: r, kg, ...o }); if (o.merke) t.merke = o.merke; return t; };
  fast(G.rect(0, -.05, 4, .1)); fast(G.rect(-1.19, .6, .02, 1.2));
  // 1. Renner fram og tilbake
  const renne = (a, b) => fast(G.beam(a, b, .016)); renne([-1.18, 1.15], [-.5, 1.03]); renne([-1.0, .87], [-.3, .985]); fast(G.rect(-.292, 1.04, .016, .11)); renne([-1.18, .815], [-.735, .745]);
  kule(-1.12, 1.15 + .026, .024, .12, { merke: 'start' });
  // 2. Dominoen, hver brikke litt større enn den før. Kula treffer den første høyt, ellers skyver den bare
  const H = .664; let h = .1, x = -.7; const D = []; while (x < -.06) { D.push([x, h]); x += h * .56; h *= 1.05; } for (const [x, h] of D) del(G.rect(x, H + h / 2 + 2e-4, h * .16, h));
  // 3. Den siste dytter ei tung kule utfor kanten
  const xk = D.at(-1)[0] + D.at(-1)[1] * .08 + .034; fast(boks(-.734, H - .024, xk + .007, H)); kule(xk, H + .0302, .03, .3, { sprett: .55, merke: 'tung' });
  // 4. Vippa: den tunge kula lander på den ene enden, og den lille på den andre blir kastet
  const px = xk + .24, py = .11, L = .25; fast([[[px - .035, 0], [px + .035, 0], [px + .008, py - .02], [px - .008, py - .02]]]); const v = -Math.asin((py - .012) / L), P = (a, b = 0) => [px + a * Math.cos(v) - b * Math.sin(v), py + a * Math.sin(v) + b * Math.cos(v)];
  const stopp = .3, sy = py + (L - .02) * Math.sin(stopp) - .0095; fast(boks(px - L * Math.cos(stopp), 0, px - L + .034, sy)); // den stopper før den er vannrett, så kula kastes framover og ikke bakover
  const vippe = del(G.union(G.beam(P(-L), P(L), .018), [G.beam(P(L - .006), P(L - .006, .03), .012)], 1e-4)[0]); vippe.uknuselig = 1; w.join({ type: 'bolt', x: px, y: py, ting: [vippe] }); kule(...P(L - .036, .009 + .0205), .02, .06, { merke: 'liten' });
  // 5. Klokka henger i toppen av kastet
  const kx = .6, ky = .612; fast(boks(kx - .05, ky + .125, kx + .05, ky + .141)); fast(boks(kx - .006, ky + .1, kx + .006, ky + .126));
  const klokke = del(klokkeform(kx, ky, 1), 'staal'); klokke.merke = 'klokke'; klokke.uknuselig = 1; w.join({ type: 'bolt', x: kx, y: ky + .078, ting: [klokke] });
  // 6. Lokket er en vektarm. Kula treffer den korte enden, og fem ballonger slipper ut
  const lx = .81, bx = 1.11, ly = .31, arm = .19; fast(boks(lx, 0, lx + .014, ly - .02)); fast(G.beam([bx - .035, 0], [bx + .012, ly - .012], .014)); const lokk = del(G.union(boks(lx - arm, ly - .006, bx + .012, ly + .006), [boks(lx - arm, ly, lx - arm + .012, ly + .065)], 1e-4)[0]); lokk.uknuselig = 1; w.join({ type: 'bolt', x: lx + .007, y: ly, ting: [lokk] });
  const F = ['#e4382b', '#f0a81c', '#2f7fd6', '#2fa36b', '#e0578f']; [[.07, .06], [.2, .06], [.07, .19], [.21, .185], [.14, .125]].forEach(([x, y], i) => kule(lx + .014 + x, y + .01, i === 4 ? .04 : .06, ballongkg(.06), { loft: 1, farge: F[i] }));
  return w;
}

// ---------- telleren ----------
// Hvem satte hvem i gang? Alt som ligger i ro når tida begynner, står på venteliste. Rører det seg senere, har kjeden nådd fram dit.
export class Kjede {
  constructor() { this.vent = null; this.n = 0; this.forst = this.sist = 0; this.front = null; this.sagt = false; }
  steg(w) {
    if (!this.vent) {
      if (w.tid < .35) return; const S = w.S; this.vent = new Map(); let f = 0; for (const t of w.ting) if (t.dyn && !t.gruppe && !/^mann-/.test(t.merke || '')) { /* en sprellemann er én ting */ const v = t.pb.getLinearVelocity(), fart = Math.hypot(v.x, v.y) / S; if (fart < .012 * w.bredde && Math.abs(t.pb.getAngularVelocity()) < .25) this.vent.set(t, [t.x, t.y, t.a]); else if (fart > f) { f = fart; this.front = t; } } // det som alt er på vei, er det som setter det hele i gang
      for (const l of w.ledd) if (l.lite || l.fart) { this.vent.delete(l.a); this.vent.delete(l.b); } this.start = this.front ? 0 : null; return;
    }
    if (w.grip && this.vent.delete(w.grip.t) && this.start === null) { this.start = w.tid; this.front = w.grip.t; } // du dyttet selv
    const d = .012 * w.bredde; for (const [t, [x, y, a]] of this.vent) if (Math.hypot(t.x - x, t.y - y) > d || Math.abs(t.a - a) > .12) { this.vent.delete(t); this.n++; this.forst ||= w.tid; this.start ??= w.tid; this.sist = w.tid; this.front = t; }
  }
  // En ekte kjede tar tid. En mur som raser i ett smell, er ikke det
  get sek() { return this.sist - (this.start || 0); }
  // den som satte i gang det hele, er også med i rekka
  get antall() { return this.n + (this.front ? 1 : 0); }
  get ekte() { return this.antall >= 5 && this.sist - this.forst > .3; }
  ferdig(w) { return this.ekte && w.tid - this.sist > 1.8; }
}
