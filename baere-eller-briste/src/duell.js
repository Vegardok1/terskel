// Duell: to spillere bygger hver sin side av samme brett, med samme oppgave og like mye å bygge med.
// Så blir loddene tyngre, eller bakken rister mer og mer, til en av dem gir seg.
//
// Alt på et brett er tegnet slik det står på høyre side. Venstre side er en nøyaktig kopi, bare flyttet. Den var speilvendt først,
// men da ble trekantnettet i de to ulikt, og samme bru kunne tåle nesten dobbelt så mye på den ene siden. Reglene (Kamp) vet ikke noe om skjermen, og kan prøves alene.
import * as G from './geom.js';
import { World } from './world.js';

export const BREDDE = 1.6, SIDER = [-1, 1];
const klem = (v, a, b) => Math.min(b, Math.max(a, v)), boks = (x0, y0, x1, y1) => G.rect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0);
const MIDT = .8, legg = (f, s) => (s > 0 ? f : G.translate(f, -MIDT, 0));

// ---------- brettene ----------
// fast: klosser som står fast. last: loddet hver av dem skal holde. ute: hvor det er lov å bygge.
// streker: slik maskinen bygger, fra det enkleste til det beste. Hver er [punkter, tykkelse].
export const BRETT = {
  bru: {
    navn: 'Brua', tekst: 'Bygg ei bru under loddet. Så blir det tyngre og tyngre.', mat: 'gran', t: .02, kg: .5, prove: 'last', laer: 'Høyden teller mest. Dobbelt så høy bjelke tåler fire ganger så mye.',
    lag: r => { const d = r() * .07; return { fast: [[.06, -.3, .19, 0], [.61, -.3, .74, 0]], last: [.4 + d, .05, 20, .045], ute: [.05, -.16, .75, .16], d }; },
    streker: ({ d }) => { const m = .4 + d; return [
      [[[[.12, .02], [.68, .02]], .035]],
      [[[[.12, .024], [.68, .024]], .048], [[[.2, -.02], [m, -.02], [.6, -.02]], .03]],
      [[[[.11, .03], [.69, .03]], .038], [[[.208, .01], [m, -.135], [.592, .01]], .04], [[[m, .02], [m, -.13]], .03]],
      [[[[.11, .03], [.69, .03]], .04], [[[.21, 0], [m, -.12], [.59, 0]], .034], [[[m, .02], [m, -.12]], .034]],
      [[[[.11, .021], [.69, .021]], .055], [[[.234, 0], [m, -.074], [.566, 0]], .027], [[[m, .03], [m, -.074]], .036]],
    ]; },
  },
  taarn: {
    navn: 'Tårnet', tekst: 'Hold loddet høyt oppe. Så rister bakken, mer og mer.', mat: 'gran', t: .02, kg: .55, prove: 'skjelv', laer: 'Jo bredere bein, jo vanskeligere er det å velte. Et tverrtre stiver dem av, og en kant på toppen holder på loddet.',
    lag: r => { const h = r() * .06; return { fast: [], last: [.4, .16 + h, 20, .05], ute: [.05, -.3, .75, .3], d: h }; },
    streker: ({ d }) => {
      const T = .16 + d, topp = [[[.33, T - .02], [.47, T - .02]], .038], bein = (st, sb, w, tb, tw, yk, wk, lp) => { const u = (T - yk) / (T + .3), k = st + (sb - st) * u; return [[[[.4 - tb, T - tw / 2 - .001], [.4 + tb, T - tw / 2 - .001]], tw], [[[.4 - st, T - tw / 2], [.4 - sb, -.29]], w], [[[.4 + st, T - tw / 2], [.4 + sb, -.29]], w], [[[.4 - k, yk], [.4 + k, yk]], wk], [[[.339, T - .01], [.339, T + lp]], .018], [[[.461, T - .01], [.461, T + lp]], .018]]; }; return [
        [topp, [[[.4, T - .03], [.4, -.29]], .06]],
        [topp, [[[.36, T - .03], [.18, -.29]], .036], [[[.44, T - .03], [.62, -.29]], .036], [[[.27, -.1], [.53, -.1]], .024]],
        [topp, [[[.36, T - .03], [.22, -.29]], .036], [[[.44, T - .03], [.58, -.29]], .036], [[[.28, -.12], [.52, -.12]], .026]],
        bein(.086, .298, .042, .105, .034, -.157, .017, .043),
        bein(.043, .282, .026, .071, .023, -.239, .039, .021),
      ]; },
  },
  glass: {
    navn: 'Glassbrua', tekst: 'Nå bygger du i glass. Det tåler mye trykk og nesten ikke noe strekk.', mat: 'glass', t: .01, kg: 1.3, prove: 'last', laer: 'Glass tåler mye mer trykk enn strekk. To staver som lener seg mot hverandre, blir nesten bare klemt, og slår enhver bjelke.',
    lag: r => { const d = r() * .05; return { fast: [[.02, -.3, .1, .12], [.1, -.3, .18, -.14], [.62, -.3, .7, -.14], [.7, -.3, .78, .12]], last: [.4 + d, .07, 20, .045], ute: [.05, -.2, .75, .2], d }; },
    streker: ({ d }) => { const m = .4 + d, tak = w => [[[[.085, -.13], [m, .029 - w / 2], [.715, -.13]], w], [[[m, .02], [m, .069]], .055]]; return [ // en bjelke i glass ryker av strekket, men to som lener seg mot hverandre blir bare klemt
      [[[[.13, -.12], [.67, -.12]], .035], [[[m, -.12], [m, .06]], .04]],
      [[[[.13, -.11], [.67, -.11]], .05], [[[m, -.11], [m, .055]], .04]],
      [[[[.12, -.1], [.68, -.1]], .075], [[[m, -.1], [m, .069]], .04]],
      tak(.035),
      tak(.05),
    ]; },
  },
};
export const REKKE = ['bru', 'taarn', 'glass'];

const tilfeldig = fro => { let a = fro >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Brettet som et oppdrag, så resten av appen vet hva som er lov. side: hvem som bygger nå (0 eller 1)
export function brett(id, fro = 1) {
  const b = BRETT[id], P = b.lag(tilfeldig(fro)), ting = [{ type: 'fast', flate: boks(-BREDDE / 2, -.36, BREDDE / 2, -.3) }, { type: 'fast', flate: boks(-.005, -.3, .005, .36) }]; // veggen i midten: det den ene mister, skal ikke rive ned den andre
  for (const s of SIDER) { for (const f of P.fast) ting.push({ type: 'fast', flate: legg(boks(...f), s) }); const [x, y, kg, str] = P.last; ting.push({ type: 'lodd', x: s < 0 ? x - MIDT : x, y, kg, str, merke: s < 0 ? 'v' : 'h' }); }
  const soner = SIDER.map(s => (s > 0 ? P.ute : [P.ute[0] - MIDT, P.ute[1], P.ute[2] - MIDT, P.ute[3]]));
  return { P, soner, o: { id: 'duell-' + id, navn: b.navn, tekst: b.tekst, kapittel: 'Duell', scene: { bredde: BREDDE, g: 9.81, t: b.t, mat: b.mat, ting, ledd: [] }, mat: [b.mat], maksKg: b.kg, verktoy: ['strek', 'frihand', 'boks', 'sirkel', 'kutt'], sone: soner[0], start: null, mal: [], hint: [], stjerner: null, prove: b.prove } };
}

// Slik maskinen bygger på nivå 1 til 5: en flate for hver strek, i verdenens koordinater
export function maskin(id, P, nivaa, side) { const S = BRETT[id].streker(P), n = S[klem(Math.round(nivaa), 1, S.length) - 1]; return n.map(([pkt, w]) => legg(G.stroke(pkt, w, BREDDE * 2e-4)[0], SIDER[side])); }

export const sideAv = x => (x < 0 ? 0 : 1);
export const egne = (w, side) => w.ting.filter(t => t.type === 'del' && t.dyn && sideAv(t.x) === side);
export const brukt = (w, side) => egne(w, side).reduce((s, t) => s + t.kg, 0);

// ---------- dommeren ----------
// Kalles etter hvert steg. Gir seg når begge har tapt, eller litt etter at den første gjorde det.
export class Kamp {
  constructor(w, prove) {
    this.w = w; this.prove = prove; this.lodd = ['v', 'h'].map(m => w.ting.find(t => t.merke === m)); this.kg0 = this.lodd.map(l => l.kg); this.y0 = this.lodd.map(l => l.y); this.x0 = this.lodd.map(l => l.x); this.f = 1; this.a = 0;
    this.ut = [null, null]; /* { verdi, hvorfor, brudd } når en side har tapt */ this.sprekk = [null, null]; this.da = [null, null]; this.t = 0; this.slutt = false; this.ror = null;
  }
  get verdi() { return this.prove === 'skjelv' ? this.a : this.kg0[0] * this.f; }
  get i_gang() { return this.t > 1.5; }
  _tap(s, hvorfor) { if (this.ut[s]) return; const d = this.da[s], q = d && this.t - d.t < 1.5 ? d : { verdi: this.verdi, t: this.t }; /* falt loddet like etter sprekken, var det sprekken som avgjorde det */ this.ut[s] = { ...q, hvorfor: this.sprekk[s] ? 'brudd' : hvorfor, brudd: this.sprekk[s], naa: this.t }; }
  // En sprekk er ikke et tap i seg selv. En bue kan sprekke og likevel stå. Det er loddet som avgjør
  brudd(e) { const s = sideAv(e.x); if (this.sprekk[s]) return; this.sprekk[s] = e; this.da[s] = { verdi: this.verdi, t: this.t }; }
  steg(h) {
    if (this.slutt) return; const { w } = this; this.t += h; const ro = 1.5, L = this.lodd;
    if (this.t < ro) { L.forEach((l, i) => { if (!w.ting.includes(l) || this.y0[i] - l.y > .09) this._tap(i, 'falt'); }); if (this.t + h >= ro) { this.ynull = L.map(l => l.y); this.xnull = L.map(l => l.x); } }
    else {
      if (this.prove === 'skjelv') { if (!this.ror) { this.ror = w.skjelv = { a: 0, f: 2.1, sek: 1e4, t: 0 }; } this.a = this.ror.a = Math.min(4, .035 * Math.exp(.42 * (this.t - ro))); }
      else {
        let u = 0; for (const t of w.ting) if (t.fem && !this.ut[sideAv(t.x)]) u = Math.max(u, t.maks || 0, t.knekk || 0); this.rate ||= klem(Math.log(1 / Math.max(u, 1e-6)) / 6, .12, 1); this.f *= Math.exp(this.rate * h * (u > .85 ? .5 : 1)); L.forEach((l, i) => { if (!this.ut[i] && w.ting.includes(l)) w.settKg(l, this.kg0[i] * this.f); });
      }
      L.forEach((l, i) => { if (!w.ting.includes(l) || this.ynull[i] - l.y > .06 || Math.abs(l.x - this.xnull[i]) > .14) this._tap(i, 'falt'); });
    }
    const [a, b] = this.ut, n = !!a + !!b; if (n) { this.etter = (this.etter || 0) + h; if (n === 2 ? this.etter > 1.1 && this.t - Math.max(a.naa, b.naa) > .9 : this.etter > (this.prove === 'skjelv' ? 4.5 : 5)) this.slutt = true; } if (this.t > 45) this.slutt = true;
  }
  // -1 når de tapte samtidig (eller begge fortsatt står)
  get vinner() { const [a, b] = this.ut; if (!a && !b) return -1; if (!a) return 0; if (!b) return 1; return Math.abs(a.t - b.t) < .012 ? -1 : a.t > b.t ? 0 : 1; }
}

export const tomScene = o => World.load({ ...o.scene, ting: o.scene.ting.map(t => ({ ...t, laast: 1 })) });
