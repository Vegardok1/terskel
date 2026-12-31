// All lyden. Ingen filer: hver lyd regnes ut én gang som en liten bølge (dempede svingninger og filtrert støy) og spilles i ny
// tonehøyde, styrke og klang hver gang. Store ting klinger dypere, harde slag klinger lysere. Feiler lyden, går appen videre uten.
import { MATERIALER } from './materials.js';

const MAKS = 20;                                   // samtidige stemmer. Spenningslyden bruker fire til
const klem = (v, a, b) => Math.min(b, Math.max(a, v)), tall = (v, r) => (Number.isFinite(v) ? v : r), trapp = (v, a, b) => { v = klem((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const fro = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = h + 0x6d2b79f5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// ---------- verkstedet der bølgene lages ----------
class Benk {
  constructor(sr, sek, r) { this.sr = sr; this.v = new Float32Array(Math.ceil(sr * sek)); this.r = r; }
  mellom(a, b) { return a + (b - a) * this.r(); }
  // Dempet svingning: starter i null, dør ut med tidskonstant tau
  tone(t0, f, tau, a, att = 0) {
    const { v, sr } = this, w = 2 * Math.PI * f / sr; if (w > 2.8) return; const r = Math.exp(-1 / (tau * sr)), c = 2 * r * Math.cos(w), r2 = r * r, o = Math.round(t0 * sr), n = Math.min(v.length - o, Math.ceil(tau * sr * 10)), g = att ? Math.exp(-1 / (att * sr)) : 0; let y1 = 0, y2 = -Math.sin(w) / r, e = 1;
    for (let i = 0; i < n; i++) { e *= g; v[o + i] += a * y1 * (1 - e); const y = c * y1 - r2 * y2; y2 = y1; y1 = y; }
  }
  toner(t0, f, tau, a, skjelv = .03) { f.forEach((x, i) => this.tone(t0, x * this.mellom(1 - skjelv, 1 + skjelv), tau[i], a[i])); }
  // Støy mellom to frekvenser, med samme styrke uansett hvor smalt båndet er
  sus(t0, lo, hi, tau, a, att = .0002) {
    const { v, sr, r } = this, o = Math.round(t0 * sr), n = Math.min(v.length - o, Math.ceil((tau * 9 + att * 4) * sr)), d = Math.exp(-1 / (tau * sr)), u = Math.exp(-1 / (att * sr)), g = f => Math.tan(Math.PI * Math.min(f / sr, .46)), gl = g(hi), gh = g(lo), k = 1.41, al = 1 / (1 + gl * (gl + k)), ah = 1 / (1 + gh * (gh + k)); a *= Math.sqrt(sr / 2 / Math.max(300, Math.min(hi, sr * .46) - lo)) * .9;
    let l1 = 0, l2 = 0, h1 = 0, h2 = 0, e = 1, s = 1; for (let i = 0; i < n; i++) {
      let x = r() * 2 - 1, q = x - l2, b = al * (l1 + gl * q), c = l2 + gl * b; l1 = 2 * b - l1; l2 = 2 * c - l2; x = c;
      q = x - h2; b = ah * (h1 + gh * q); c = h2 + gh * b; h1 = 2 * b - h1; h2 = 2 * c - h2; v[o + i] += a * (x - k * b - c) * e * (1 - s); e *= d; s *= u;
    }
  }
  // Tone som glir fra f0 til f1
  feie(t0, f0, f1, tf, tau, a, att = .0003) { const { v, sr } = this, o = Math.round(t0 * sr), n = Math.min(v.length - o, Math.ceil((tau * 9 + att * 3) * sr)); let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; v[o + i] += a * Math.sin(p) * Math.exp(-t / tau) * (1 - Math.exp(-t / att)); p += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / tf)) / sr; } }
  // Mange små hendelser som tynnes ut over tid
  korn(n, t0, lengde, skjev, f) { for (let i = 0; i < n; i++) { const u = Math.pow(this.r(), skjev); f(t0 + lengde * u, 1 - u * .85); } }
  // Fjerner skjevhet, metter litt, klipper stille slutt og toner ut, så ingenting klikker
  ferdig(mett = 0) {
    const { v, sr } = this, R = 1 - 2 * Math.PI * 28 / sr; let x1 = 0, y = 0, topp = 0; for (let i = 0; i < v.length; i++) { const x = v[i]; y = x - x1 + R * y; x1 = x; v[i] = y; topp = Math.max(topp, Math.abs(y)); }
    if (!(topp > 0 && topp < 1e6)) return new Float32Array(64); const M = Math.tanh(mett || 1); let slutt = 0; for (let i = 0; i < v.length; i++) { v[i] = mett ? .95 * Math.tanh(mett * v[i] / topp) / M : .95 * v[i] / topp; if (Math.abs(v[i]) > 4e-4) slutt = i; }
    const n = Math.min(v.length, slutt + Math.ceil(sr * .012)), u = v.slice(0, n), k = Math.min(n, Math.ceil(sr * .01)); for (let i = 0; i < k; i++) u[n - 1 - i] *= i / k; for (let i = 0; i < 8 && i < n; i++) u[i] *= i / 8; return u;
  }
}

// ---------- oppskriftene ----------
const LAG = {
  brudd: {
    plast(b) { b.sus(0, 1400, 10000, .0018, 2.6); b.sus(0, 700, 5200, .007, .5); b.toner(0, [640, 1510, 2540, 3900, 5700], [.026, .024, .018, .012, .008], [.32, .4, .34, .24, .14]); const t = b.mellom(.007, .016); b.sus(t, 2000, 9000, .0014, 1); b.toner(t, [980, 2300, 4400], [.016, .012, .008], [.2, .22, .15]); return b.ferdig(1.8); },
    pla(b) { b.sus(0, 700, 5200, .0024, 2.2); b.sus(0, 400, 2600, .009, .5); b.toner(0, [390, 870, 1490, 2350], [.022, .018, .013, .008], [.4, .42, .28, .16]); b.korn(5, .008, .06, 1.3, (t, s) => { b.sus(t, 900, 4800, .0016, .45 * s); b.tone(t, b.mellom(700, 1900), .007, .25 * s); }); return b.ferdig(1.8); },
    glass(b) { b.sus(0, 2600, 17000, .0024, 2.4); b.sus(0, 5000, 16000, .014, .3); b.toner(0, [2180, 3520, 4790, 6700, 9150, 11900], [.035, .06, .052, .04, .03, .02], [.16, .3, .34, .3, .22, .14], .05); b.korn(4, .006, .05, 1, (t, s) => { b.sus(t, 4000, 16000, .0012, .5 * s); b.tone(t, b.mellom(3000, 8000), .03, .3 * s); }); return b.ferdig(1.5); },
    is(b) { b.sus(0, 1500, 9000, .0022, 2.2); b.feie(0, 5200, 640, .011, .05, .5); b.feie(b.mellom(.018, .03), 3900, 760, .014, .045, .3); b.toner(0, [890, 1740, 2660, 4150], [.045, .042, .03, .018], [.24, .28, .2, .12]); b.korn(6, .01, .09, 1.4, (t, s) => b.sus(t, 1600, 7000, .002, .35 * s)); return b.ferdig(1.6); },
    tre(b) { b.sus(0, 600, 5200, .003, 2.4); b.sus(0, 250, 1500, .014, .5); b.toner(0, [205, 425, 790, 1310, 2070], [.036, .032, .022, .015, .01], [.34, .46, .42, .28, .16], .06); b.korn(12, .012, .24, 1.7, (t, s) => { const a = s * b.mellom(.12, .55); b.sus(t, 800, 4600, b.mellom(.0012, .004), a); b.tone(t, b.mellom(450, 1700), b.mellom(.006, .013), a * .8); }); return b.ferdig(1.8); },
    stein(b) { b.sus(0, 250, 3400, .005, 2); b.toner(0, [128, 262, 470, 815, 1240], [.036, .03, .022, .014, .009], [.55, .6, .46, .28, .14], .06); b.sus(.004, 140, 900, .06, .42, .003); b.korn(12, .02, .28, 1.6, (t, s) => b.sus(t, 300, 2100, b.mellom(.002, .007), .3 * s * b.r())); return b.ferdig(1.7); },
    metall(b) { b.sus(0, 700, 3600, .004, .3, .002); const t = .004; b.sus(t, 800, 9000, .003, 2.4); const f = b.mellom(188, 205); [1, 2.76, 5.4, 8.93, 13.34, 18.6].forEach((k, i) => { const tau = [.15, .24, .21, .15, .1, .06][i], a = [.26, .62, .6, .42, .28, .15][i]; b.tone(t, f * k * b.mellom(.99, 1.01), tau, a); b.tone(t, f * k * b.mellom(1.003, 1.009), tau * .9, a * .45); }); b.toner(t, [860, 2230], [.08, .07], [.16, .16]); return b.ferdig(1.5); },
    kjeks(b) { b.sus(0, 900, 7500, .0026, 2); b.tone(0, b.mellom(330, 420), .008, .6); b.korn(30, .002, .13, 1.25, (t, s) => { const lo = b.mellom(900, 2600); b.sus(t, lo, lo * 3, b.mellom(.0007, .0028), s * b.mellom(.2, .85)); if (b.r() < .4) b.tone(t, b.mellom(380, 950), .004, .3 * s); }); return b.ferdig(1.8); },
  },
  // Små biter som faller etterpå
  dryss: {
    glass(b) { b.korn(26, 0, .62, 1.5, (t, s) => { const f = 2900 * Math.pow(3.4, b.r()), a = s * b.mellom(.12, 1), d = b.mellom(.01, .045); b.sus(t, 5000, 15000, .0006, a * .25); b.tone(t, f, d, a * .6); b.tone(t, f * b.mellom(1.5, 1.9), d * .6, a * .35); }); return b.ferdig(1.2); },
    is(b) { b.korn(16, 0, .42, 1.5, (t, s) => { const f = b.mellom(1300, 3800), a = s * b.mellom(.12, 1); b.sus(t, 1800, 7000, .0012, a * .4); b.tone(t, f, b.mellom(.005, .014), a * .5); }); return b.ferdig(1.2); },
    stein(b) { b.sus(0, 200, 1100, .1, .28, .02); b.korn(26, 0, .5, 1.5, (t, s) => { const a = s * b.mellom(.1, .8); b.sus(t, 320, 1900, b.mellom(.002, .006), a); b.tone(t, b.mellom(240, 800), .007, a * .5); }); return b.ferdig(1.2); },
    kjeks(b) { b.korn(18, 0, .3, 1.4, (t, s) => b.sus(t, b.mellom(1400, 2600), 7500, b.mellom(.0006, .002), s * b.mellom(.1, .8))); return b.ferdig(1); },
  },
  stot: {
    plast(b) { b.sus(0, 1500, 8000, .0009, .4); b.toner(0, [560, 1310, 2240, 3450], [.022, .019, .012, .008], [.6, .55, .34, .2], .05); return b.ferdig(1); },
    pla(b) { b.sus(0, 800, 4500, .001, .4); b.toner(0, [370, 840, 1420, 2200], [.017, .013, .008, .005], [.65, .5, .28, .14], .05); return b.ferdig(1); },
    glass(b) { b.sus(0, 4000, 15000, .0007, .25); b.toner(0, [1960, 3370, 5250, 7700], [.07, .08, .05, .03], [.4, .55, .38, .2], .05); return b.ferdig(0); },
    is(b) { b.sus(0, 1500, 7000, .001, .4); b.feie(0, 3000, 920, .006, .03, .4); b.toner(0, [960, 1910, 3120], [.032, .026, .016], [.5, .4, .22], .05); return b.ferdig(1); },
    tre(b) { b.sus(0, 500, 3200, .0012, .45); b.toner(0, [255, 515, 930, 1480], [.034, .026, .015, .009], [.6, .7, .42, .2], .05); return b.ferdig(1); },
    stein(b) { b.sus(0, 250, 1800, .003, .7); b.toner(0, [172, 345, 640, 1060], [.02, .017, .011, .006], [.7, .65, .4, .2], .05); return b.ferdig(1.2); },
    metall(b) { b.sus(0, 1500, 7000, .0008, .35); const f = b.mellom(255, 280); [1, 2.76, 5.4, 8.93, 13.3].forEach((k, i) => b.tone(0, f * k * b.mellom(.99, 1.01), [.1, .17, .14, .09, .05][i], [.35, .6, .42, .22, .1][i])); return b.ferdig(1); },
    kjeks(b) { b.sus(0, 1300, 7000, .0018, 1); b.toner(0, [690, 1560], [.006, .004], [.4, .3], .08); b.korn(3, .003, .02, 1, (t, s) => b.sus(t, 1500, 6000, .0009, .3 * s)); return b.ferdig(1); },
  },
  // Lodd og andre tunge ting: dypt dunk som også høres på en liten høyttaler, med litt messing i toppen
  tung: { lodd(b) { b.feie(0, 150, 62, .022, .075, 1); b.feie(0, 330, 185, .012, .032, .5); b.sus(0, 120, 900, .009, .45); b.toner(0, [655, 1490, 2790], [.1, .07, .04], [.07, .06, .035]); return b.ferdig(1.6); } },
  // Kroppen under et brudd: et kort trykk i lufta
  kropp: { alle(b) { b.feie(0, 210, 74, .014, .036, 1); b.sus(0, 150, 1300, .004, .5); return b.ferdig(1.8); } },
  knirk: {
    // Tre og metall: feste og slipp, mange små napp som treffer de samme egentonene
    tre(b) { let t = .004, f = b.mellom(34, 46); const n = Math.round(b.mellom(16, 24)), m = [395, 770, 1190, 1880].map(x => x * b.mellom(.88, 1.14)); for (let i = 0; i < n; i++) { const a = Math.sin(Math.PI * (i + .7) / (n + .6)) * b.mellom(.55, 1); m.forEach((x, k) => b.tone(t, x * (1 + .12 * i / n), [.009, .008, .006, .004][k], a * [.6, .7, .5, .25][k])); b.sus(t, 900, 4000, .0008, a * .25); t += b.mellom(.88, 1.12) / f; f *= 1.045; } return b.ferdig(1); },
    metall(b) { let t = .004, f = b.mellom(62, 74); for (let i = 0; i < 34; i++) { const a = Math.sin(Math.PI * (i + .5) / 34) * b.mellom(.6, 1); b.toner(t, [232, 588, 1105, 1760], [.03, .026, .016, .01], [a * .6, a * .5, a * .28, a * .12], .012); t += b.mellom(.94, 1.06) / f; f *= .985; } return b.ferdig(1); },
    is(b) { const f = b.mellom(.88, 1.12); b.feie(0, 2350 * f, 980 * f, .05, .17, .5, .012); b.feie(.012, 3300 * f, 1465 * f, .06, .13, .28, .015); b.feie(b.mellom(.1, .17), 1750 * f, 730 * f, .07, .15, .4, .02); b.sus(0, 3000, 9000, .0012, .12); return b.ferdig(0); },
    glass(b) { b.korn(3, .001, .09, 1, (t, s) => { b.tone(t, b.mellom(5200, 8800), .006, .6 * s); b.sus(t, 6000, 15000, .0006, .3 * s); }); return b.ferdig(0); },
    plast(b) { b.korn(9, .001, .16, .9, (t, s) => { b.tone(t, b.mellom(1700, 3400), .004, s * b.mellom(.3, 1)); b.sus(t, 2000, 8000, .0007, .4 * s); }); return b.ferdig(1); },
    pla(b) { b.korn(9, .001, .17, .9, (t, s) => { b.tone(t, b.mellom(800, 1900), .005, s * b.mellom(.3, 1)); b.sus(t, 900, 4500, .001, .4 * s); }); return b.ferdig(1); },
    stein(b) { b.korn(15, .001, .24, .9, (t, s) => { b.sus(t, 170, 850, b.mellom(.003, .008), s * b.mellom(.2, 1)); b.tone(t, b.mellom(180, 420), .009, .3 * s); }); return b.ferdig(1); },
    kjeks(b) { b.korn(7, .001, .12, .9, (t, s) => b.sus(t, 1500, 6500, b.mellom(.0007, .002), s * b.mellom(.3, 1))); return b.ferdig(1); },
  },
  // Noe treffer vannet: et dunk av vann som gir seg, sus fra spruten, og bobler som glir oppover i tone etterpå
  smell: {
    ballong(t) { t.sus(0, 300, 9000, .012, 1.1); t.sus(.001, 120, 1400, .03, .9); t.feie(0, 420, 90, .03, .035, .8); t.sus(.02, 1800, 7000, .06, .1); return t.ferdig(1); },
  },
  plask: {
    vann(b) { b.feie(0, 210, 78, .05, .07, .9, .004); b.sus(0, 180, 1500, .045, .8, .004); b.sus(.012, 900, 7500, .1, .42, .012); b.korn(22, .06, .55, 1.3, (t, s) => { const f = b.mellom(420, 1500); b.feie(t, f, f * b.mellom(1.15, 1.7), .02, b.mellom(.008, .022), .3 * s, .002); }); b.korn(16, .1, .6, 1.2, (t, s) => b.sus(t, 2500, 9000, .002, .22 * s)); return b.ferdig(1); },
  },
  // Fyrverkeri: dunket når raketten går, smellet, ekkoet som ruller mellom fjellene, og knitringen fra titan og glødende kull
  fyr: {
    avfyr(b) { b.feie(0, 150, 58, .03, .08, .9); b.sus(0, 200, 2200, .045, .6); b.sus(.02, 1100, 5200, .16, .2, .09); return b.ferdig(1.2); },
    smell(b) { b.sus(0, 90, 1300, .05, 1.7, .0012); b.feie(0, 130, 40, .055, .2, 1.1, .002); b.sus(.006, 45, 420, .3, .8, .008); b.sus(0, 1200, 6500, .011, .4); return b.ferdig(1.7); },
    sno(b) { b.korn(16, 0, .075, 1, (t, s) => b.sus(t, 1300, 5400, b.mellom(.0015, .006), s * b.mellom(.15, .8))); b.sus(0, 260, 900, .018, .3, .004); return b.ferdig(1); },
    rull(b) { b.sus(0, 50, 330, .3, 1, .09); b.sus(.34, 45, 260, .24, .6, .12); return b.ferdig(.8); },
    knitter(b) { b.korn(120, 0, 1.4, .8, (t, s) => { const lo = b.mellom(1700, 4200); b.sus(t, lo, lo * 3, b.mellom(.0006, .0024), s * b.mellom(.08, 1)); }); return b.ferdig(1.2); },
  },
  klikk: {
    sett(b) { b.sus(0, 1500, 7000, .0008, .3); b.toner(0, [780, 1720, 2900], [.017, .012, .007], [.6, .4, .18], 0); return b.ferdig(1); },
    kutt(b) { b.sus(0, 2600, 9000, .02, .55, .006); b.sus(.028, 1500, 7000, .0011, .8); b.toner(.028, [1240, 2650], [.012, .008], [.35, .25], 0); return b.ferdig(1); },
    tegn(b) { b.sus(0, 1300, 5200, .011, 1, .003); return b.ferdig(0); },
    angre(b) { b.toner(0, [880, 1850], [.014, .008], [.5, .22], 0); b.toner(.065, [590, 1240], [.02, .011], [.6, .24], 0); return b.ferdig(0); },
    feil(b) { for (const t of [0, .12]) { b.feie(t, 250, t ? 165 : 185, .012, .04, .9, .001); b.tone(t, t ? 335 : 375, .022, .3); b.sus(t, 300, 1500, .002, .2); } return b.ferdig(.8); },
    klar(b) { [[0, 587.33], [.095, 880], [.19, 1174.66]].forEach(([t, f], i) => b.klang(t, f, .2 + .05 * i, [.7, .62, .75][i])); return b.ferdig(0); },
    stjerne(b) { b.klang(0, 1174.66, .2, 1); return b.ferdig(0); },
  },
};
// En liten messingskål som får et lett slag
Benk.prototype.klang = function (t, f, tau, a) { this.tone(t, f, tau, a * .7, .0015); this.tone(t, f * 1.0022, tau * .9, a * .3, .0015); this.tone(t, f * 2.71, tau * .32, a * .17, .001); this.tone(t, f * 5.15, tau * .12, a * .07); this.sus(t, 2500, 9000, .0009, a * .05); };
const LENGDE = { brudd: 1.1, dryss: .9, stot: .7, tung: .8, kropp: .4, knirk: .95, klikk: 2.2, plask: .95, smell: .5, fyr: 2.4 }, ANTALL = { fyr: 2, plask: 3, smell: 3, brudd: 3, dryss: 2, stot: 2, knirk: 2 };

// Hvor sterkt hver lyd spilles, stilt så materialene høres omtrent like sterke ut
const STYRKE = {
  brudd: { plast: .95, pla: .95, glass: .8, is: .85, tre: .95, stein: 1, metall: .66, kjeks: .85 }, dryss: { glass: .34, is: .3, stein: .42, kjeks: .28 }, stot: { plast: .6, pla: .62, glass: .42, is: .55, tre: .65, stein: .7, metall: .42, kjeks: .5 },
  knirk: { plast: .16, pla: .16, glass: .035, is: .11, tre: .24, stein: .22, metall: .17, kjeks: .18 }, klikk: { sett: .3, kutt: .24, tegn: .07, angre: .22, feil: .34, klar: .17, stjerne: .16 },
};
const KROPP = { plast: .5, pla: .5, glass: .28, is: .5, tre: .65, stein: 1, metall: .5, kjeks: .16 };

// ---------- avspilling ----------
export class Lyd {
  constructor(ctx = null, { tilfeldig = Math.random } = {}) { Object.assign(this, { ctx, r: tilfeldig, stemmer: [], feil: null, antallFeil: 0, _paa: true, _volum: .8, _lager: new Map(), _sist: {}, _kn: {}, _eier: !ctx, _b: 0, _fersk: 0, _treg: 0, _stum: 0 }); }
  _trygt(f) { try { return f(); } catch (e) { this.feil = e; this.antallFeil++; return undefined; } }

  // Kalles ved første trykk. Nettlesere slipper ikke lyd løs før det, og iPhone først når fingeren løftes, så vi prøver igjen til det går.
  start() {
    this._trygt(() => {
      if (!this.ctx) {
        const K = globalThis.AudioContext || globalThis.webkitAudioContext; if (!K) return; this.ctx = new K({ latencyHint: 'interactive' });
        const vekk = () => this._vekk(); for (const h of ['pointerup', 'touchend', 'click', 'keydown']) globalThis.addEventListener?.(h, vekk, { passive: true, capture: true });
        globalThis.document?.addEventListener('visibilitychange', () => this._trygt(() => { if (document.hidden) this.ctx.suspend()?.catch?.(() => {}); else this._vekk(); }));
      }
      if (!this.inn) this._koble(); if (this._paa) this._vekk(); else if (this._eier) this.ctx.suspend()?.catch?.(() => {});
    });
  }
  _vekk() { this._trygt(() => { if (this._eier && this._paa && this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !globalThis.document?.hidden) this.ctx.resume()?.catch?.(() => {}); }); }
  _klar() { return this.inn && this._paa && (!this._eier || this.ctx.state === 'running'); } // en lydmotor som sover, ville samlet opp alt og spilt det på én gang
  _koble() {
    const c = this.ctx, g = v => { const n = c.createGain(); n.gain.value = v; return n; }, komp = c.createDynamicsCompressor(), tak = c.createWaveShaper(), foer = g(.5), rom = c.createConvolver(), vaat = g(.16);
    const inn = g(1), tort = g(1); this.master = g(0);
    komp.threshold.value = -10; komp.knee.value = 8; komp.ratio.value = 4; komp.attack.value = .003; komp.release.value = .16;
    // Taket: rett linje opp til 0,6, så mykt mot 0,95. Ingenting slipper over.
    const k = new Float32Array(4097); for (let i = 0; i < k.length; i++) { const x = (i - 2048) / 1024, a = Math.abs(x); k[i] = Math.sign(x) * (a <= .6 ? a : .6 + .35 * Math.tanh((a - .6) / .35)); } tak.curve = k;
    // Et lite rom med harde vegger, så lyden ikke står i et vakuum
    const n = Math.ceil(c.sampleRate * .3), ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch), r = fro('rom' + ch); let l = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, x = (r() * 2 - 1) * Math.exp(-t / .05) * Math.min(1, t / .006) * (1 - i / n); l += (x - l) * .45; d[i] = l * .16; } for (const [t, a] of [[.0071, .5], [.0113, -.4], [.0179, .32], [.0241, -.22]]) d[Math.round((t + ch * .0009) * c.sampleRate)] += a; }
    rom.normalize = false; rom.buffer = ir;
    inn.connect(komp); inn.connect(rom); rom.connect(vaat); vaat.connect(komp); tort.connect(komp); komp.connect(foer); foer.connect(tak); tak.connect(this.master); this.master.connect(c.destination);
    this.inn = inn; this.tort = tort; this.master.gain.setValueAtTime(this._maal(), c.currentTime);
  }
  _maal() { return this._paa ? Math.pow(this._volum, 1.5) : 0; }
  _still() { this._trygt(() => { if (this.master) this.master.gain.setTargetAtTime(this._maal(), this.ctx.currentTime, .015); }); }
  get paa() { return this._paa; }
  set paa(v) { this._paa = !!v; this._still(); if (this._paa) this._vekk(); else { this._streng(0); if (this._eier && this.ctx) setTimeout(() => this._trygt(() => { if (!this._paa) this.ctx.suspend()?.catch?.(() => {}); }), 250); } }
  get volum() { return this._volum; }
  set volum(v) { this._volum = klem(tall(+v, this._volum), 0, 1); this._still(); }

  _lyd(slag, navn, nr = 0) {
    const id = `${slag}:${navn}:${nr}`; let b = this._lager.get(id); if (b !== undefined) return b; const f = LAG[slag]?.[navn]; b = null;
    if (f) { const v = f(new Benk(this.ctx.sampleRate, LENGDE[slag], fro(id))); b = this.ctx.createBuffer(1, v.length, this.ctx.sampleRate); b.getChannelData(0).set(v); }
    this._lager.set(id, b); return b;
  }
  _spill(slag, navn, { niva = 1, rate = 1, pan = 0, om = 0, lys = 2e4, tort = false } = {}) {
    if (!this.inn || !this._paa || this.ctx.state === 'closed' || !(niva > .004)) return; const c = this.ctx, naa = c.currentTime, S = this.stemmer;
    for (let i = S.length - 1; i >= 0; i--) if (S[i].slutt <= naa) S.splice(i, 1);
    if (S.length >= MAKS) { // fullt: den svakeste må vike, eller så dropper vi den nye
      let m = 0, best = Infinity; S.forEach((s, i) => { const v = s.niva * klem((s.slutt - naa) / s.lengde, .05, 1); if (v < best) { best = v; m = i; } }); if (best > niva) return;
      const [s] = S.splice(m, 1); s.g.gain.setTargetAtTime(0, naa, .004); s.src.stop(naa + .03);
    }
    const nr = Math.floor(this.r() * (ANTALL[slag] || 1)), buf = this._lyd(slag, navn, nr); if (!buf) return;
    rate = klem(tall(rate, 1), .4, 2.5); const t = naa + klem(tall(om, 0), 0, 1), src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; src.playbackRate.value = rate; g.gain.value = klem(niva, 0, 1.2);
    let ut = src; if (lys < 16000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = klem(lys, 200, c.sampleRate * .45); ut.connect(f); ut = f; }
    ut.connect(g); ut = g; if (c.createStereoPanner && pan) { const p = c.createStereoPanner(); p.pan.value = klem(tall(pan, 0), -1, 1); ut.connect(p); ut = p; } ut.connect(tort ? this.tort : this.inn);
    const l = buf.duration / rate, s = { src, g, niva, lengde: l, slutt: t + l + .01 }; S.push(s); src.start(t); src.onended = () => { const i = S.indexOf(s); if (i >= 0) S.splice(i, 1); try { ut.disconnect(); } catch { /* alt borte */ } };
  }
  _ny(id, sek, niva = 1) { const s = this._sist[id], naa = this.ctx.currentTime; if (s && naa - s[0] < sek && niva < s[1] * 1.5) return false; this._sist[id] = [naa, niva]; return true; }
  _skjelv(d) { return 1 + (this.r() * 2 - 1) * d; }

  // Hendelsene fra w.drain(): brudd, stot og knirk
  hendelse(h, w) {
    this._trygt(() => {
      if (!this._klar() || !h) return; const naa = this.ctx.currentTime, bredde = tall(w?.bredde, 1.2), ref = tall(w?.handkraft, 1800) || 1800, pan = klem(tall(h.x, 0) / bredde * 1.1, -.6, .6);
      if (h.type === 'brudd') {
        if (this._rad?.t !== naa) this._rad = { t: naa, n: this._rad && naa - this._rad.t < .05 ? this._rad.n * .7 : 0 }; const nr = Math.floor(this._rad.n++); if (nr > 7) return; // mange brudd på én gang: de første bærer lyden
        const f = klangfarge(h.mat), m = tall(Math.sqrt(h.del?.areal), 0) || lengde(h.sti) * .5 || bredde * .12, stor = klem(m / (bredde * .13), .1, 1);
        // Lasten kan ha hoppet av akkurat idet det ryker, så vi regner også med hva bruddflaten holdt: spenning · lengde · tykkelse
        const holdt = .3 * Math.abs(tall(h.grunn?.sigma, 0)) * lengde(h.sti) * tall(h.del?.t, .01), F = Math.max(tall(h.kraft, 0), holdt), kraft = klem(.8 + .1 * Math.log10((F || ref) / ref), .45, 1), niva = kraft * (.2 + .8 * stor) * (nr ? .75 : 1), rate = klem(Math.pow(.16 / m, .3), .62, 1.55), om = nr ? this.r() * .03 * Math.min(nr, 4) : 0;
        this._spill('brudd', f, { niva: niva * STYRKE.brudd[f] * this._skjelv(.1), rate: rate * this._skjelv(.07), pan, om, lys: 4500 + 19000 * niva * niva });
        if (nr < 3) this._spill('kropp', 'alle', { niva: niva * KROPP[f] * stor, rate: klem(rate, .7, 1.3) * this._skjelv(.08), pan: pan * .5, om });
        if (LAG.dryss[f] && nr < 4) for (let i = 0, n = 1 + ((h.biter?.length || 0) > 2 && nr < 2); i < n; i++) this._spill('dryss', f, { niva: STYRKE.dryss[f] * niva * this._skjelv(.25) * (i ? .7 : 1), rate: klem(rate, .8, 1.3) * this._skjelv(.16), pan: pan + (this.r() - .5) * .5, om: om + .012 + this.r() * .05 + i * .16 });
        this._stum = naa + .35; this._streng(0); this.naarBrudd?.(h);
      } else if (h.type === 'stot') {
        const F = tall(h.F, 0) / ref, niva = klem(.58 + .19 * Math.log10(Math.max(F, 1e-9)), 0, 1); if (niva < .05) return;
        const f = klangfarge(h.mat, 'lodd'), tung = tall(h.tung, f === 'lodd' ? 1e9 : 0) / (ref / 9.81 / 4), dunk = f === 'lodd' || tung > .12;
        if (dunk && this._ny('dunk', .07, niva)) this._spill('tung', 'lodd', { niva: .85 * niva * (f === 'lodd' ? 1 : klem(.55 + .25 * Math.log10(tung), .3, 1)), rate: klem(1.12 - .14 * Math.log10(Math.max(tung, .1)), .75, 1.3) * this._skjelv(.05), pan: pan * .6, lys: 500 + 9000 * niva * niva });
        if (f !== 'lodd' && this._ny('stot' + f, .05, niva)) this._spill('stot', f, { niva: STYRKE.stot[f] * niva * this._skjelv(.15), rate: klem(1.3 - .35 * niva, .8, 1.3) * this._skjelv(.1), pan, om: this.r() * .006, lys: 1500 + 17000 * niva });
      } else if (h.type === 'smell') { this._spill('smell', 'ballong', { niva: .8, rate: klem(.16 * this.r() + 1.35 - 4 * tall(h.r, .08) / (w?.bredde || 1), .6, 1.4), pan });
      } else if (h.type === 'plask') {
        const n = klem(tall(h.niva, .5), .08, 1); if (this._ny('plask', .08, n)) this._spill('plask', 'vann', { niva: .62 * n * this._skjelv(.12), rate: klem(1.5 - .75 * klem(tall(h.stor, .15) * 3, 0, 1), .7, 1.5) * this._skjelv(.08), pan, lys: 2500 + 16000 * n });
      } else if (h.type === 'flyt') { // stål som gir etter, stønner
        const f = klangfarge(h.mat); if (this._ny('flyt', .5)) for (let i = 0; i < 3; i++) this._spill('knirk', f, { niva: STYRKE.knirk[f] * (1.1 - .25 * i), rate: (.5 + .07 * i) * this._skjelv(.06), pan, om: i * (.13 + this.r() * .08) });
      } else if (h.type === 'knirk') {
        const f = klangfarge(h.mat), b = tall(h.bruk, .9), k = klem((b - .75) / .25, .1, 1), s = this._kn[f] || (this._kn[f] = { t: -9, b: 0, n: 0 });
        if (naa - s.t > 2.5 || b > s.b + .02) { s.n = 0; s.b = b; } if (!this._ny('knirk' + f, .22 + .22 * Math.min(s.n, 8))) return; s.t = naa; s.n++; // står noe og knirker lenge uten å bli verre, gir vi oss etter hvert
        this._spill('knirk', f, { niva: STYRKE.knirk[f] * (.4 + .6 * k) * Math.max(.25, Math.pow(.84, s.n - 1)) * this._skjelv(.2), rate: (.92 + .16 * k) * this._skjelv(.08), pan });
      }
    });
  }

  // Tingens egen klang: hver deltone er en dempet svingning med den tonen formen og materialet gir (tone.js). a: hvor sterkt hver svarer.
  klinge(hz, tau, a, { okt = 0, niva = .6, pan = 0, om = 0, demp = 1 } = {}) {
    return this._trygt(() => {
      if (!this._klar() || !hz.length || !(niva > .01)) return false; const c = this.ctx, sr = c.sampleRate, m = 2 ** okt, T = tau.map(t => klem(t * demp / Math.max(1, m), .012, 3.2)), id = [okt, demp, ...hz.map(f => Math.round(f * 4)), ...a.map(v => Math.round(v * 24))].join(); let b = this._klang?.get(id);
      if (!b) {
        const d = new Benk(sr, Math.min(5.5, Math.max(...T) * 6 + .05), this.r); hz.forEach((f, i) => { const F = f * m; if (F < 17000 && Math.abs(a[i]) > .01) d.tone(0, F, T[i], a[i], .0004 + .3 / F); }); // myk start, som en klubbe med litt filt
        const topp = d.v.reduce((q, v) => Math.max(q, Math.abs(v)), 0); d.sus(0, 900, 5200, .0035, .1 * topp); const v = d.ferdig(); b = c.createBuffer(1, v.length, sr); b.getChannelData(0).set(v); (this._klang ||= new Map()).set(id, b); if (this._klang.size > 60) this._klang.delete(this._klang.keys().next().value);
      }
      const naa = c.currentTime, S = this.stemmer; for (let i = S.length - 1; i >= 0; i--) if (S[i].slutt <= naa) S.splice(i, 1); if (S.length >= MAKS) { const [q] = S.splice(0, 1); q.g.gain.setTargetAtTime(0, naa, .004); q.src.stop(naa + .03); }
      const src = c.createBufferSource(), g = c.createGain(), t = naa + klem(tall(om, 0), 0, 1); src.buffer = b; g.gain.value = klem(niva, 0, 1); let ut = src; ut.connect(g); ut = g; if (c.createStereoPanner && pan) { const q = c.createStereoPanner(); q.pan.value = klem(tall(pan, 0), -1, 1); ut.connect(q); ut = q; } ut.connect(this.inn);
      const q = { src, g, niva, lengde: b.duration, slutt: t + b.duration + .01 }; S.push(q); src.start(t); src.onended = () => { const i = S.indexOf(q); if (i >= 0) S.splice(i, 1); try { ut.disconnect(); } catch { /* alt borte */ } }; return true;
    });
  }

  // Fyrverkeriet. Skjermen sier selv når smellet er framme
  fyr(navn, o = {}) { this._trygt(() => { if (this._klar()) this._spill('fyr', navn, { ...o, niva: (o.niva ?? 1) * this._skjelv(.08), rate: (o.rate ?? 1) * this._skjelv(.05) }); }); }
  // Små lyder i verktøyene. Flere stjerner på rad går oppover.
  klikk(slag) {
    this._trygt(() => {
      if (!this.inn || !this._paa || !LAG.klikk[slag] || !this._ny('klikk' + slag, slag === 'tegn' ? .08 : .025)) return; let rate = 1;
      if (slag === 'stjerne') { const naa = this.ctx.currentTime, s = this._stj; this._stj = { t: naa, n: s && naa - s.t < 1.6 ? (s.n + 1) % 3 : 0 }; rate = [1, 1.25992, 1.49831][this._stj.n]; } else if (slag !== 'klar') rate = this._skjelv(.035);
      this._spill('klikk', slag, { niva: STYRKE.klikk[slag], rate, tort: slag !== 'klar' && slag !== 'stjerne' });
    });
  }

  // Kalles hvert bilde: konstruksjonen synger svakt når den bærer, og strammes mot brudd.
  // Lyden er tydeligst når lasten endrer seg og trekker seg tilbake når alt står i ro. Slutter kallene (pause, annen fane), toner den ut selv.
  bilde(w, dt) {
    this._trygt(() => {
      if (!this._klar()) return; this._varm(w); const naa = this.ctx.currentTime, gikk = naa - (this._bildeT ?? -1); if (gikk < .024 && naa >= (this._bildeT ?? 0)) return; this._bildeT = naa;
      let b = 0; for (const t of w?.ting || []) if (t?.bruk > b) b = t.bruk; b = klem(tall(b, 0), 0, 1); const d = klem(gikk, 0, .1), foer = this._b; this._b += (b - this._b) * (1 - Math.exp(-d / .09));
      const endring = Math.abs(this._b - foer); this._fersk = klem(this._fersk * Math.exp(-d / 2.2) + endring * 7, 0, 1); this._treg = klem(this._treg * Math.exp(-d / 14) + endring * 9, 0, 1); b = this._b;
      const vaken = Math.max(.12 + .38 * this._treg + .5 * this._fersk, .8 * trapp(b, .8, .97)); this._streng(naa < this._stum ? 0 : trapp(b, .025, .16) * (.35 + .65 * b) * vaken, b);
    });
  }
  // Fire toner som en streng: grunntone (to nesten like), kvint og oktav. Mot brudd glir de litt fra hverandre og begynner å skjelve.
  _streng(niva, b = this._b) {
    this._trygt(() => {
      const c = this.ctx, naa = c?.currentTime; let s = this.streng; if (!c || (!s && !(niva > .002))) return;
      if (!s) {
        s = this.streng = { ut: c.createGain(), lp: c.createBiquadFilter(), o: [], sist: naa }; s.ut.gain.value = 0; s.lp.type = 'lowpass'; s.lp.Q.value = .4; s.lp.frequency.value = 900; s.lp.connect(s.ut); s.ut.connect(this.inn);
        const boelge = this._boelge || (this._boelge = c.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, .42, .2, .07, .04]))); for (let i = 0; i < 4; i++) { const o = c.createOscillator(), g = c.createGain(); o.setPeriodicWave(boelge); g.gain.value = 0; o.frequency.value = this._tone(i, b); o.connect(g); g.connect(s.lp); o.start(naa); s.o.push({ o, g }); }
      }
      if (niva > .002) s.sist = naa; else if (naa - s.sist > 1.2) { for (const { o } of s.o) o.stop(naa + .02); this.streng = null; return; }
      const styrke = [.5, .42, .5 * trapp(b, .1, .5), .42 * trapp(b, .4, .85)]; s.o.forEach(({ o, g }, i) => { o.frequency.setTargetAtTime(this._tone(i, b), naa, .05); g.gain.setTargetAtTime(styrke[i], naa, .08); }); s.lp.frequency.setTargetAtTime(500 + 2300 * b * b, naa, .08);
      s.ut.gain.cancelScheduledValues(naa + 1e-4); s.ut.gain.setTargetAtTime(klem(niva, 0, 1) * .046, naa, niva > .002 ? .09 : .035); s.ut.gain.setTargetAtTime(0, naa + .3, .12);
    });
  }
  // Med musikk på faller strengen på toner som passer til den (D, E, Fiss, A og H). Rett før brudd slipper den taket og blir sur
  _trinn(b) { const m = 15 * b, sist = this._note ?? 0; if (Math.abs(m - sist) > 1.7) { let v = 0; for (let o = 0; o < 24; o += 12) for (const s of [0, 2, 4, 7, 9]) if (Math.abs(o + s - m) < Math.abs(v - m)) v = o + s; this._note = v; } return Math.pow(2, ((this._note ?? 0) + 1.3 * trapp(b, .86, 1)) / 12); }
  _tone(i, b) { const f = 146.83 * (this.stemt ? this._trinn(b) : Math.pow(2, 1.25 * b)), skjev = b * b * b; return f * [1, 1.0024 + .006 * skjev, 1.5 * (1 + .009 * skjev), 2 * (1 - .007 * skjev)][i]; }

  // Regner ut én lyd per bilde for materialene som er i bruk, så det første bruddet ikke hakker
  _varm(w) {
    const nokkel = [...new Set((w?.ting || []).map(t => t?.mat && t.type === 'del' ? klangfarge(t.mat) : ''))].sort().join(); if (nokkel !== this._varmt) { this._varmt = nokkel; this._ko = []; for (const f of nokkel.split(',')) if (f) for (const s of ['brudd', 'stot', 'knirk', 'dryss']) if (LAG[s][f]) for (let i = 0; i < ANTALL[s]; i++) this._ko.push([s, f, i]); this._ko.push(['kropp', 'alle', 0], ['tung', 'lodd', 0]); }
    while (this._ko?.length) { const [s, f, i] = this._ko.shift(); if (!this._lager.has(`${s}:${f}:${i}`)) { this._lyd(s, f, i); break; } }
  }
}
const lengde = s => { let l = 0; for (let i = 1; i < (s?.length || 0); i++) l += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return tall(l, 0); };
// Is og 3D-print har egne klanger. Ting uten materiale fra lista (lodd, bil, underlag) er bare tunge.
function klangfarge(m, uten = 'plast') { if (typeof m === 'string') m = MATERIALER[m]; if (!m?.id) return uten; return LAG.brudd[m.id] ? m.id : LAG.brudd[m.lyd] ? m.lyd : 'plast'; }
