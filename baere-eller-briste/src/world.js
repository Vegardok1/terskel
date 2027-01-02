// Verdenen: ting som faller, støter, bæres og brister. Bevegelsen regnes med planck (Box2D), spenningen med Fem,
// og kraftfordelingen med fordel.js. Alt utenfor denne fila er i SI. Inni planck er lengder ganget med S, så bordet alltid er 20 enheter bredt.
import { kapsel, gaa, kikk, over } from './gubbe.js';
import { finnMagneter, magnetsteg, magnetlaster } from './magnet.js';
import { ballongsteg, smell, treg, ballongkg, FARGER } from './ballong.js';
import * as pl from '../lib/planck.js';
import earcut from '../lib/earcut.js';
import * as G from './geom.js';
import { Fem, principal, vonMises, lengderetning } from './fem.js';
import { materiale, utnyttelse, hakkfast } from './materials.js';
import { fordel } from './fordel.js';
import { Blaas } from './vind.js';
import { Sjo } from './sjo.js';
import { flyt, knekk, pakk, pakkUt, slaa, tvang } from './plast.js';

pl.Settings.linearSlop = .0045;
const SKINN = .0022; // tynt skinn rundt formene. To skinn er så vidt tynnere enn overlappet motoren godtar. Da klemmes ikke noe som passer akkurat mellom to vegger, og begge beina på noe som står, har kontakt hele tiden
const V = pl.Vec2, na = () => (globalThis.performance ? performance.now() : Date.now());
const LOS = 'los', stoy = i => { const q = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return (q - Math.floor(q) - .5) * .3; }; // et tau eller en finger holder ikke igjen til siden
const femLager = new Map(); // like former deler utregning

function lagFem(flate, nu, bredde, engang, likt) {
  const g = bredde * (likt ? 1e-14 : 1e-5) /* likt: to nesten like former skal ikke dele, ellers avhenger svaret av hva som ble regnet før */, key = `${bredde}|${nu}|` + JSON.stringify(flate.map(r => r.map(p => [Math.round(p[0] / g), Math.round(p[1] / g)]))); let f = femLager.get(key);
  if (f) { femLager.delete(key); femLager.set(key, f); return f; }
  const q = Math.sqrt(G.area(flate)) / bredde, o = q < .02 ? { minTri: 20, maxTri: 60 } : q < .05 ? { minTri: 70, maxTri: 200 } : q < .1 ? { minTri: 140, maxTri: 420 } : { minTri: 240, maxTri: 800 };
  f = new Fem(flate, nu, o); if (!(f.area > 0) || f.ne < 2) throw new Error('Formen er for tynn'); if (engang) return f; femLager.set(key, f); if (femLager.size > 160) femLager.delete(femLager.keys().next().value); return f;
}

// Deler en flate i konvekse biter med høyst åtte hjørner
export function konveks(flate, tol) {
  const f = flate.map(r => { const q = G.cleanRing(r, tol); return q.length > 2 ? q : r; }), d = f.flat(2), hull = []; let k = 0; for (let i = 0; i < f.length - 1; i++) { k += f[i].length; hull.push(k); }
  const t = earcut(d, hull), P = [], X = i => d[2 * i], Y = i => d[2 * i + 1], kr = (a, b, c) => (X(b) - X(a)) * (Y(c) - Y(b)) - (Y(b) - Y(a)) * (X(c) - X(b));
  for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]], q = kr(a, b, c); if (Math.abs(q) > tol * tol * .02) P.push(q > 0 ? [a, b, c] : [a, c, b]); }
  for (let igjen = true; igjen;) { // slå sammen naboer så lenge resultatet er konvekst
    igjen = false; const E = new Map(); P.forEach((p, i) => { if (p) p.forEach((a, j) => E.set(a + '_' + p[(j + 1) % p.length], [i, j])); });
    const par = []; for (const [key, [i, j]] of E) { const [a, b] = key.split('_').map(Number); if (a < b) { const o = E.get(b + '_' + a); if (o) par.push([Math.hypot(X(a) - X(b), Y(a) - Y(b)), i, j, o[0], o[1]]); } } par.sort((a, b) => b[0] - a[0]); const brukt = new Set();
    for (const [, i, j, u, v] of par) { if (brukt.has(i) || brukt.has(u)) continue; const p = P[i], q = P[u], n = p.length + q.length - 2; if (n > 8) continue; const r = [...p.slice(j + 1), ...p.slice(0, j + 1)].slice(0, p.length - 0), s = [...q.slice(v + 1), ...q.slice(0, v + 1)], m = [...r.slice(0, -1), ...s.slice(0, -1)]; if (m.length !== n || m.some((_, x) => kr(m[x], m[(x + 1) % n], m[(x + 2) % n]) < -tol * tol * 1e-3)) continue; P[i] = m; P[u] = null; brukt.add(i); brukt.add(u); igjen = true; }
  }
  return P.filter(Boolean).map(p => p.map(i => [X(i), Y(i)]));
}

// Et gitter med mange små hull støter som om hullene var tette. Ingenting stort nok til å bety noe kommer inn der, og da går det fort
export const utenSmaahull = (f, B) => (f.length > 10 ? f.filter((r, i) => !i || Math.abs(G.ringArea(r)) > (.05 * B) ** 2) : f);

export class World {
  constructor({ bredde = 1.2, g = 9.81, t = .01, mat = 'akryl', bunn = -1.5, bolt = 1, vist = 1, fri = 0, utenpaa = 0, uvekt = 0, lett = false } = {}) {
    Object.assign(this, { bredde, g, t, mat, bunn: bunn * bredde, S: 20 / bredde, tid: 0, ting: [], ledd: [], kontakter: [], hendelser: [], _id: 1, budsjett: 7, forstorr: 1, vist /* demper hvor overdrevet bøyningen vises */, fri: fri ? 1 : 0 /* 1: ingenting holder lasten på plass sidelengs, så rammer kan svaie over ende */, grip: null, vind: null /* { stoff: 'luft'|'vann', fart } */, hav: null /* { y, hoyde, lengde }: hvor vannet står, og bølgene */, uknuselig: false, utenpaa: utenpaa ? 1 : 0 /* 1: delene går utenpå hverandre og støter ikke sammen, som i en maskin */, uvekt: uvekt ? 1 : 0 /* 1: tyngden drar bare i lodd og last, ikke i delene, som når man ser bort fra egenvekta */, penner: [], lett /* bare bevegelsen, ingen spenning: når mange skal prøves på én gang */ });
    this.tol = bredde * 4e-4; this.lapp = bredde * .008; this.bolt = bolt; this.boltR = bredde * .013 * bolt; this.handkraft = .0022 * bredde * t * 70e6; this.motorkraft = this.handkraft * bredde * .05;
    this.pw = new pl.World({ gravity: V(0, -g * this.S), allowSleep: true, continuousPhysics: false }); this.vegg = this.pw.createBody(); this.pw.on('begin-contact', c => { const a = c.getFixtureA().t, b = c.getFixtureB().t; if (a?.merke === 'klokke' && b?.dyn) a._slaatt = this.tid; else if (b?.merke === 'klokke' && a?.dyn) b._slaatt = this.tid; /* et kort slag er borte igjen når steget er ferdig */ if (a?.merke === 'rivekule' && b?.type === 'del') a._traff = true; else if (b?.merke === 'rivekule' && a?.type === 'del') b._traff = true; if (a?.type === 'presse' || b?.type === 'presse' || a?.mag || b?.mag) c.setRestitution(0); });
    // Ting som møtes i samme bolt, ligger utenpå hverandre og dytter ikke
    this._ikke = new Set(); this.pw.on('pre-solve', c => { if (this.uvekt || this._rolig) c.setRestitution(0); /* der det regnes, skal ingenting sprette. Spretten kunne holde seg selv i live under et stort moment */ const ta = c.getFixtureA().t, tb = c.getFixtureB().t, a = ta?.id, b = tb?.id; if (ta?.type === 'gubbe' ? (tb?.type === 'del' || tb?.fin) && over(this, ta, c, 1) : tb?.type === 'gubbe' && (ta?.type === 'del' || ta?.fin) && over(this, tb, c, -1)) c.setEnabled(false); if (this._ikke.size && this._ikke.has(a < b ? a * 1e6 + b : b * 1e6 + a)) c.setEnabled(false); for (const s of this._forbi) if (this.tid < s.til && ((a === s.o && s.b.has(b)) || (b === s.o && s.b.has(a)))) c.setEnabled(false); }); this._forbi = []; /* det som nettopp slo noe i to, stanser ikke mot stubben som henger igjen */
    this._minSlag = .07 * Math.sqrt(g * bredde) * this.S;
  }

  // ---------- bygge ----------
  add(o) {
    const S = this.S, id = o.id && !this.ting.some(t => t.id === o.id) ? (this._id = Math.max(this._id, o.id + 1), o.id) : this._id++; let t = { id, type: o.type, t: o.t || this.t, a: o.a || 0 };
    if (o.type === 'del' || o.type === 'fast') {
      let f = G.clean(o.flate, this.tol * .5); if (!f) return null; if (!o.lokal) { const c = o.type === 'fast' ? [0, 0] : G.centroid(f); if (o.a && o.x !== undefined) f = G.transform(f, 0, 0, 0); t.x = c[0]; t.y = c[1]; f = G.translate(f, -c[0], -c[1]); } else { t.x = o.x; t.y = o.y; }
      t.flate = f; t.areal = G.area(f); if (o.fin) t.fin = 1;
      if (o.type === 'del') { if (o.ru) t.ru = 1; if (o.tann) t.tann = o.tann; t.mat = materiale(o.mat || this.mat); t.dyn = true; if (o.treg > 1) { t.treg = o.treg; this._rolig = true; } /* så mange ganger tregere, men like tung: en lett bjelke under tunge lodd ligger da i ro */ if (Array.isArray(o.aare)) t.aare = o.aare; if (o.lokal && Array.isArray(o.former)) t.former = o.former; if (this.lett) t.kg = t.areal * t.t * t.mat.rho; else { try { if (o.pl && t.mat.duktil && o.lokal) pakkUt(t, o.pl); this._femPaa(t); } catch { return null; } t.kg = t.fem.area * t.t * t.mat.rho; } }
      this._kropp(t, o.type === 'del' ? 'dynamic' : 'static', konveks(utenSmaahull(f, this.bredde), o.fin ? this.tol * .25 : Math.max(this.tol, Math.sqrt(t.areal) * .004)), { friction: t.tann ? .06 /* smurt */ : t.ru ? RU : t.mat ? t.mat.mu : (t.mu = o.mu) ?? .5, restitution: t.mat ? t.mat.sprett : .1 }, t.type === 'del' && !t.tann ? rundt(f) : 0);
      if (t.dyn) t.pb.setMassData({ mass: t.kg * (t.treg || 1), center: V(0, 0), I: (t.fem ? t.fem.J : G.treghet(f)) * t.t * t.mat.rho * S * S * (t.treg || 1) });
    } else if (o.type === 'lodd' || o.type === 'kule') {
      const kule = o.type === 'kule' || o.form === 'kule', r = o.str || this.bredde * Math.min(.075, Math.max(.022, .03 * Math.cbrt(o.kg / (this.refKg || (this.refKg = this._refKg()))))); Object.assign(t, { type: kule ? 'kule' : 'lodd', kg: o.kg, dyn: true, str: r, mat: { mu: .5, sprett: .08, lyd: 'metall', navn: 'Lodd' } });
      if (kule) { t.x = o.x; t.y = o.y; t.flate = G.circle(0, 0, r, 40); if (o.sprett) t.sprett = Math.min(.95, o.sprett); this._kropp(t, 'dynamic', null, { friction: o.sprett ? .25 : .5, restitution: o.mag ? 0 : t.sprett || .08 }, r); if (o.mag) { t.mag = 1; t.mat = { mu: .3, sprett: .1, lyd: 'metall', navn: 'Magnet' }; t.pb.setAngularDamping(5); t.pb.setLinearDamping(2.2); } if (o.loft) { t.loft = 1; t.farge = FARGER.includes(o.farge) ? o.farge : FARGER[id % FARGER.length]; t.kg = ballongkg(r); t.mat = { mu: .8, sprett: .5, lyd: 'gummi', navn: 'Ballong' }; } }
      else { t.flate = [loddform(r)]; t.x = o.x; t.y = o.lokal ? o.y : o.y + r; this._kropp(t, 'dynamic', konveks(t.flate, r * .02), { friction: .6, restitution: .05 }); }
      const I = t.kg * r * r * (kule ? .5 : .55); t.pb.setMassData({ mass: t.kg, center: V(0, 0), I: I * S * S }); if (t.loft) { const m = treg(r); t.pb.setMassData({ mass: m, center: V(0, 0), I: m * r * r * .5 * S * S }); t.pb.setGravityScale(t.kg / m); }
    } else if (o.type === 'gubbe') { const h = o.str; Object.assign(t, { kg: o.kg, dyn: true, str: h, fart: o.fart || h, dir: o.dir || 1, x: o.x, y: o.lokal ? o.y : o.y + h / 2, flate: kapsel(h), mat: { mu: 0, sprett: 0, lyd: 'tre', navn: 'Sprellemannen' } }); if (o.vent) t.vent = 1; this._kropp(t, 'dynamic', konveks(t.flate, h * .004), { friction: 0, restitution: 0 }); t.pb.setFixedRotation(true); t.pb.setMassData({ mass: t.kg, center: V(0, 0), I: 0 }); /* i den rekkefølgen, ellers regnes massen ut på nytt */ t.pb.setSleepingAllowed(false); t.topp = t.y; }
    else if (o.type === 'bil') return this._bil(o, id);
    else if (o.type === 'presse') {
      const b = o.bredde || this.bredde * .05, l = o.retning || [0, -1], n = Math.hypot(l[0], l[1]), d = [l[0] / n, l[1] / n], h = this.bredde * .05; Object.assign(t, { kg: this._refKg() * .1, dyn: true, retning: d, bredde: b, rate: o.rate || this._refKg() * 40, maks: o.maks || 1e12, F: 0, tilstand: 'ned', x: o.x - d[0] * h / 2, y: o.y - d[1] * h / 2, a: Math.atan2(d[1], d[0]) + Math.PI / 2, spiss: [o.x, o.y], mat: { mu: .5, sprett: 0, lyd: 'metall', navn: 'Presse' } });
      const e = h * .22; t.flate = [[[-b / 2 + e, -h / 2], [b / 2 - e, -h / 2], [b / 2, -h / 2 + e], [b / 2, h / 2], [-b / 2, h / 2], [-b / 2, -h / 2 + e]]]; this._kropp(t, 'dynamic', konveks(t.flate, h * .01), { friction: .5, restitution: 0 }); t.pb.setMassData({ mass: t.kg, center: V(0, 0), I: t.kg * (b * b + h * h) / 12 * S * S }); t.pb.setGravityScale(0); t.pb.setSleepingAllowed(false);
      this.pw.createJoint(new pl.PrismaticJoint({ collideConnected: false }, this.vegg, t.pb, V(t.x * S, t.y * S), V(d[0], d[1])));
    } else return null;
    this.ting.push(t); return t;
  }
  _refKg() { return this.handkraft / (this.g || 9.81) / 4; }
  _kropp(t, type, biter, fx, radius) {
    const S = this.S, b = t.pb = this.pw.createBody({ type, position: V(t.x * S, t.y * S), angle: t.a, linearDamping: .02, angularDamping: .04, bullet: type === 'dynamic' && t.type !== 'del' }); b.t = t; if (this.uvekt && t.type === 'del') b.setGravityScale(0); else if (t.treg) b.setGravityScale(1 / t.treg); if (type === 'dynamic') t.dyn = true; this._skap(t, biter, fx, radius);
  }
  // Ny form på en kropp som alt finnes
  _nyeSkap(t) { const b = t.pb, L = []; for (let f = b.getFixtureList(); f; f = f.getNext()) L.push(f); for (const f of L) b.destroyFixture(f); this._skap(t, konveks(utenSmaahull(t.flate, this.bredde), Math.max(this.tol, Math.sqrt(t.areal) * .004)), { friction: t.ru ? RU : t.mat.mu, restitution: t.mat.sprett }); b.setMassData({ mass: t.kg, center: V(0, 0), I: t.fem.J * t.t * t.mat.rho * this.S * this.S }); }
  _skap(t, biter, fx, radius) {
    const S = this.S, b = t.pb, skap = s => { const f = b.createFixture(s, { density: 1, ...fx }); f.t = t; };
    if (t.type === 'del') fx = { ...fx, ...this._filter(t) };
    if (radius) skap(new pl.Circle(radius * S)); else for (const p of biter) { const q = []; for (const [x, y] of p) { const l = q[q.length - 1]; if (!l || Math.hypot(x * S - l.x, y * S - l.y) > .012) q.push(V(x * S, y * S)); } while (q.length > 3 && Math.hypot(q[0].x - q[q.length - 1].x, q[0].y - q[q.length - 1].y) <= .012) q.pop(); if (q.length < 3) continue; let A = 0; for (let i = 0; i < q.length; i++) { const c = q[(i + 1) % q.length]; A += q[i].x * c.y - c.x * q[i].y; } if (Math.abs(A) < 2e-4) continue; try { const s = new pl.Polygon(q); s.m_radius = SKINN; skap(s); } catch { /* for liten bit */ } }
  }
  // Går delene utenpå hverandre, treffer de bare gulv, lodd og slikt. Tannhjul må gripe i hverandre likevel.
  _filter(t) { return this.utenpaa ? (t.tann ? { filterCategoryBits: 4, filterMaskBits: 0xffff & ~2 } : { filterCategoryBits: 2, filterMaskBits: 0xffff & ~6 }) : { filterCategoryBits: 1, filterMaskBits: 0xffff }; }
  settUtenpaa(p) { this.utenpaa = p ? 1 : 0; for (const t of this.ting) if (t.type === 'del') { const f = this._filter(t); for (let x = t.pb.getFixtureList(); x; x = x.getNext()) x.setFilterData({ groupIndex: 0, categoryBits: f.filterCategoryBits, maskBits: f.filterMaskBits }); t.pb.setAwake(true); } }
  _femPaa(t, engang) {
    const f = t.fem = t.ferdig?.f || lagFem(t.flate, t.mat.nu, this.bredde, engang, !!this.tilf), n = f.n; if (t.ferdig) { t.pl = t.ferdig.P; t.ferdig = null; } t.raa = { u: new Float32Array(2 * n), s: new Float32Array(3 * n) }; t._s = new Float32Array(3 * n); t._u = new Float32Array(2 * n); t.s = new Float32Array(3 * n); t.u = new Float32Array(2 * n); t._vs = new Float32Array(3 * n); t._vu = new Float32Array(2 * n); t.vis = { x: 0, y: 0, a: 0 }; t.bruk = 0; t.rev = (t.rev || 0) + 1; t.over = 0; t.alder = 0; t.bbox = Math.hypot(...(b => [b[2] - b[0], b[3] - b[1]])(G.bounds(t.flate)));
    t._g = Math.max(.02 / (Math.min(t.mat.fy || 1e99, t.mat.ft) / t.mat.E), t.mat.E < 1e8 ? 1 / Math.max(.2, this.forstorr * this.vist) : 0); /* gummi bøyer seg så mye at det synes uten hjelp */ t.ganger = t._g * this.forstorr * this.vist; t._ny = true;
  }
  _bil(o, id) {
    const S = this.S, l = o.str || this.bredde * .15, r = l * .15, kg = o.kg, dir = Math.sign(o.fart || 1), gr = id, u = r * .55; const k = { id, gruppe: gr, type: 'kasse', x: o.x, y: o.y + u + l * .2, a: 0, t: this.t, kg: kg * .86, bilkg: kg, dyn: true, dir, str: l, fart: o.fart || this.bredde * .12, mat: { mu: .4, sprett: .05, lyd: 'metall', navn: 'Lastebil' } };
    const f = dir > 0 ? 1 : -1, ring = [[-.5, -.2], [.5, -.2], [.5, .02], [.43, .22], [.27, .22], [.27, .1], [-.5, .1]].map(p => [p[0] * l * f, p[1] * l]); if (f < 0) ring.reverse(); k.flate = [ring]; this._kropp(k, 'dynamic', konveks(k.flate, l * .004), { friction: .4, restitution: .05, filterGroupIndex: -gr }); k.pb.setMassData({ mass: k.kg, center: V(0, -.1 * l * S), I: k.kg * l * l * .09 * S * S }); this.ting.push(k);
    k.hjul = [-1, 1].map(s => { const h = { id: this._id++, gruppe: gr, type: 'hjul', x: o.x + s * l * .32, y: o.y + r, a: 0, t: this.t, kg: kg * .07, dyn: true, str: r, flate: G.circle(0, 0, r, 32), mat: { mu: 1, sprett: .05, lyd: 'plast', navn: 'Hjul' } }; this._kropp(h, 'dynamic', null, { friction: 1.1, restitution: .02, filterGroupIndex: -gr }, r); h.pb.setMassData({ mass: h.kg, center: V(0, 0), I: h.kg * r * r / 2 * S * S }); this.ting.push(h); const j = this.pw.createJoint(new pl.RevoluteJoint({ enableMotor: true, motorSpeed: -k.fart / r, maxMotorTorque: kg * this.g * r * .45 * S * S, collideConnected: false }, k.pb, h.pb, V(h.x * S, h.y * S))); h.akse = j; return h; }); return k;
  }
  join(o) {
    const S = this.S, id = o.id && !this.ledd.some(t => t.id === o.id) ? (this._id = Math.max(this._id, o.id + 1), o.id) : this._id++; let l;
    if (o.type === 'tau') {
      const A = o.A !== undefined ? o.A : this.pick(...o.a), B = o.B !== undefined ? o.B : this.pick(...o.b); if (A === B && (A || !A)) { if (!A || A === B) return null; } l = { id, type: 'tau', a: A, b: B, la: this._lok(A, o.a), lb: this._lok(B, o.b), lengde: o.lengde || Math.hypot(o.a[0] - o.b[0], o.a[1] - o.b[1]), F: 0 }; if (!(A?.dyn || B?.dyn)) return null; if (o.k > 0) { l.k = o.k; if (o.demp !== undefined) l.demp = o.demp; }
      l.pj = l.k ? this.pw.createJoint(new pl.DistanceJoint({ length: l.lengde * S, frequencyHz: 5, dampingRatio: 0, localAnchorA: V(l.la[0] * S, l.la[1] * S), localAnchorB: V(l.lb[0] * S, l.lb[1] * S), bodyA: A?.pb || this.vegg, bodyB: B?.pb || this.vegg, collideConnected: true })) : this.pw.createJoint(new pl.RopeJoint({ maxLength: l.lengde * S, localAnchorA: V(l.la[0] * S, l.la[1] * S), localAnchorB: V(l.lb[0] * S, l.lb[1] * S), bodyA: A?.pb || this.vegg, bodyB: B?.pb || this.vegg, collideConnected: true }));
    } else {
      const treff = o.ting || this.ting.filter(t => t.type !== 'kasse' && t.type !== 'hjul' && t.type !== 'presse' && this._b(t, o.x, o.y)).reverse(), dyn = treff.find(t => t.dyn); if (!dyn) return null; const annen = treff.find(t => t !== dyn) || null; // øverst mot det under, ellers mot veggen
      l = { id, type: o.type, x: o.x, y: o.y, a: dyn, b: annen, la: this._lok(dyn, [o.x, o.y]), fx: 0, fy: 0, m: 0 }; if (o.lite) l.lite = 1; if (o.type === 'bolt' && o.fart) { l.fart = o.fart; l.maks = o.maks || this.motorkraft; } const p = V(o.x * S, o.y * S), treg = !l.fart && dyn.mat?.treg && annen?.mat?.treg ? dyn.mat.treg * (dyn.kg + annen.kg) * 9.81 * Math.sqrt(dyn.areal + annen.areal) * S * S : 0; /* leddene i en sprellemann går litt tregt, så han står til noe dytter ham */
      l.pj = this.pw.createJoint(o.type === 'feste' ? new pl.WeldJoint({ collideConnected: false }, dyn.pb, annen?.pb || this.vegg, p) : new pl.RevoluteJoint({ collideConnected: false, ...((l.fart || treg) && { enableMotor: true, motorSpeed: 0, maxMotorTorque: l.fart ? l.maks * S * S : treg }) }, dyn.pb, annen?.pb || this.vegg, p));
    }
    this.ledd.push(l); for (const t of [l.a, l.b]) t?.pb?.setAwake(true); return l;
  }
  // En penn i et punkt på en ting tegner veien punktet går
  penn(x, y) { const t = this.pick(x, y); if (!t?.dyn || t.type === 'presse') return null; const p = { id: this._id++, t, l: this._lok(t, [x, y]), sti: [] }; this.penner.push(p); return p; }
  remove(x) {
    if (this.penner.includes(x)) { this.penner.splice(this.penner.indexOf(x), 1); return; }
    if (this.ledd.includes(x)) { this.pw.destroyJoint(x.pj); this.ledd.splice(this.ledd.indexOf(x), 1); for (const t of [x.a, x.b]) t?.pb?.setAwake(true); return; }
    if (x.gruppe) { for (const t of this.ting.filter(t => t.gruppe === x.gruppe)) this._ut(t); return; } this._ut(x);
  }
  _ut(t) { if (this.grip?.t === t) this.release(); const i = this.ting.indexOf(t); if (i < 0) return; this.ledd = this.ledd.filter(l => l.a !== t && l.b !== t); this.penner = this.penner.filter(p => p.t !== t); this.pw.destroyBody(t.pb); this.ting.splice(i, 1); for (const o of this.ting) if (o.dyn) o.pb.setAwake(true); }

  // ---------- plassering ----------
  _lok(t, p) { if (!t) return [p[0], p[1]]; const c = Math.cos(-t.a), s = Math.sin(-t.a), x = p[0] - t.x, y = p[1] - t.y; return [c * x - s * y, s * x + c * y]; }
  _ver(t, p) { if (!t) return [p[0], p[1]]; const c = Math.cos(t.a), s = Math.sin(t.a); return [t.x + c * p[0] - s * p[1], t.y + s * p[0] + c * p[1]]; }
  _i(t, x, y) { const p = this._lok(t, [x, y]); return G.inside(t.flate, p[0], p[1]); }
  _b(t, x, y) { const p = this._lok(t, [x, y]); return G.boltbar(t.flate, p[0], p[1], this.bredde * .045); } // kan en bolt i punktet holde tingen?
  pick(x, y, type) { for (let i = this.ting.length - 1; i >= 0; i--) { const t = this.ting[i]; if ((!type || t.type === type) && this._i(t, x, y)) return t; } return null; }
  verdensflate(t) { return G.transform(t.flate, t.x, t.y, t.a); }

  // Bytt formen til en del. flater er i verdenskoordinater. Fart, ledd og spenning følger med.
  edit(d, flater) { return this._erstatt(d, flater.map(f => f.map(r => r.map(p => this._lok(d, p))))); }
  _erstatt(d, lokale) {
    const S = this.S, i = this.ting.indexOf(d), v = d.pb.getLinearVelocity(), om = d.pb.getAngularVelocity(), ledd = this.ledd.filter(l => l.a === d || l.b === d), nye = []; if (i < 0) return nye;
    for (const f0 of lokale) {
      const f = G.clean(f0, this.tol * .5); if (!f) continue; const c = G.centroid(f), n = { id: this._id++, type: 'del', t: d.t, a: d.a, mat: d.mat, flate: G.translate(f, -c[0], -c[1]), dyn: true, farge: d.farge, ...(d.merke && { merke: d.merke }), ...(d.laast && { laast: 1 }), ...(d.uknuselig && { uknuselig: 1 }), ...(d.mat.id === 'gran' && { aare: d.aare || lengderetning(d.fem.x, d.fem.y, d.fem.m1) }) }; n._p0 = c; [n.x, n.y] = this._ver(d, c); n.areal = G.area(n.flate); if (n.areal < (this.bredde * .009) ** 2) { (d.smuler ||= []).push({ x: n.x, y: n.y, r: Math.sqrt(n.areal) / 2 }); continue; }
      try { this._femPaa(n); } catch { continue; } n.kg = n.fem.area * n.t * n.mat.rho; this._kropp(n, 'dynamic', konveks(utenSmaahull(n.flate, this.bredde), Math.max(this.tol, Math.sqrt(n.areal) * .004)), { friction: d.mat.mu, restitution: d.mat.sprett }); n.pb.setMassData({ mass: n.kg, center: V(0, 0), I: n.fem.J * n.t * n.mat.rho * S * S });
      const rx = (n.x - d.x) * S, ry = (n.y - d.y) * S; n.pb.setLinearVelocity(V(v.x - om * ry, v.y + om * rx)); n.pb.setAngularVelocity(om); n.vis = { ...d.vis }; n.over = 0;
      const fe = n.fem, od = d.fem; for (let k = 0; k < fe.n; k++) { const e = od.find(fe.x[k] + c[0], fe.y[k] + c[1]); if (e < 0) continue; const { L1, L2, L3 } = od; for (let q = 0; q < 3; q++) { const val = L1 * d.s[3 * od.el[e * 6] + q] + L2 * d.s[3 * od.el[e * 6 + 1] + q] + L3 * d.s[3 * od.el[e * 6 + 2] + q], lav = L1 * d._s[3 * od.el[e * 6] + q] + L2 * d._s[3 * od.el[e * 6 + 1] + q] + L3 * d._s[3 * od.el[e * 6 + 2] + q]; n.s[3 * k + q] = val; n._s[3 * k + q] = lav * .5; } }
      if (d._ml) this._forhand(n, d._ml.map(l => ({ ...l, x: l.x - c[0], y: l.y - c[1] }))); if (d.vri) { const v = d.vri.map(q => ({ ...q, x: q.x - c[0], y: q.y - c[1] })).filter(q => G.inside(n.flate, q.x, q.y)); if (v.length) n.vri = v; } nye.push(n);
    }
    for (const l of ledd) { this.pw.destroyJoint(l.pj); this.ledd.splice(this.ledd.indexOf(l), 1); }
    if (this.grip?.t === d) this.release();
    for (const p of this.penner) if (p.t === d) { const q = this._ver(d, p.l), n = nye.find(t => this._i(t, ...q)); if (n) { p.t = n; p.l = this._lok(n, q); } else p.t = null; } this.penner = this.penner.filter(p => p.t);
    this.pw.destroyBody(d.pb); this.ting.splice(i, 1, ...nye);
    for (const l of ledd) {
      const er = t => (t === d ? null : t), p = l.type === 'tau' ? null : this._ver(d, l.a === d ? l.la : this._lok(d, [l.x, l.y]));
      if (l.type === 'tau') { // tauet følger biten festet sitter i. Er stoffet rundt festet borte, løsner det
        const P = this._ver(l.a, l.la), Q = this._ver(l.b, l.lb), A = l.a === d ? nye.find(t => this._i(t, ...P)) : l.a, B = l.b === d ? nye.find(t => this._i(t, ...Q)) : l.b; if (A !== undefined && B !== undefined) this.join({ type: 'tau', a: P, b: Q, A, B, lengde: l.lengde, k: l.k, demp: l.demp }); } else { const n = nye.find(t => this._b(t, ...p)), o = er(l.a === d ? l.b : l.a); if (n) { const m = this.join({ type: l.type, x: p[0], y: p[1], ting: o ? (l.a === d ? [n, o] : [o, n]) : [n], lite: l.lite, fart: l.fart, maks: l.maks }); if (m && l.fart) m._t = l._t; } }
    }
    for (const o of this.ting) if (o.dyn) o.pb.setAwake(true); return nye;
  }

  // Forhåndsvisning mens du bygger: samme laster som sist, ny form. Biten som ikke har noen laster på seg, bærer ingenting.
  _forhand(n, L) {
    const f = n.fem; L = L.filter(l => { if (G.inside(n.flate, l.x, l.y)) return true; const d = Math.hypot(f.x[f._naermest(l)] - l.x, f.y[f._naermest(l)] - l.y); return d < Math.max(l.w || 0, f.h) * 1.1; }); n._ml = L; const S = sum(L); if (L.length < 2 || !(S > 0)) { n.s.fill(0); n._s.fill(0); n.rev++; return true; }
    const X = L.reduce((q, l) => q + l.fx, 0), Y = L.reduce((q, l) => q + l.fy, 0); if (Math.hypot(X, Y) > .25 * S + 1.2 * n.kg * (this.g || 0)) return false; // en støtte er skåret bort: da vet vi ikke hva som skjer før den slippes
    const r = f.solve(L), it = 1 / n.t; for (let i = 0; i < n.s.length; i++) n.s[i] = n._s[i] = r.s[i] * it; n.laster = L; const nær = this._naer(n); let m = 0; for (let i = 0; i < f.n; i++) if (!(nær && nær[i])) m = Math.max(m, utnyttelse(n.mat, n.s[3 * i], n.s[3 * i + 1], n.s[3 * i + 2])); n._pm = m; n.laster = []; n.rev++; return true;
  }

  // ---------- dra ----------
  grab(x, y) { this.release(); const t = this.ting.filter(t => t.dyn && t.type !== 'presse' && this._i(t, x, y)).pop(); if (!t) return null; t.pb.setAwake(true); const S = this.S, fast = q => !q || !q.dyn, sitter = t.fem && this.ledd.some(l => l.type !== 'tau' && !l.k && (l.a === t && fast(l.b) || l.b === t && fast(l.a))) /* skrudd i veggen: da må hånda ta like godt i en lett del som i en tung */, stiv = d => Math.sqrt(this.handkraft / (d * this.bredde) / t.kg) / 6.28, j = this.pw.createJoint(new pl.MouseJoint({ maxForce: Math.max(this.handkraft * (sitter ? 1.8 : 1), t.kg * this.g * 4) * S, frequencyHz: t.mat?.duktil || sitter ? Math.max(4, Math.min(sitter ? 30 : 14, stiv(sitter ? .15 : .3))) : 4, /* stål må du ta i for å bøye */ dampingRatio: .8 }, this.vegg, t.pb, V(x * S, y * S))); this.grip = { t, j, l: this._lok(t, [x, y]), x, y, px: x, py: y, F: 0, fx: 0, fy: 0 }; return t; }
  pull(x, y) { if (this.grip) { this.grip.px = x; this.grip.py = y; this.grip.j.setTarget(V(x * this.S, y * this.S)); this.grip.t.pb.setAwake(true); } }
  release() { if (this.grip) { try { this.pw.destroyJoint(this.grip.j); } catch { /* kroppen er borte */ } this.grip = null; } }

  // ---------- tid ----------
  step(dt) {
    if (this._knutet !== this.ledd.length + '|' + (this.ledd.at(-1)?.id || 0)) this._knuter();
    this._treghet();
    // Tungt på lett krever mange små steg før kreftene er i ro. Store hauger får færre, ellers blir det tregt.
    const nk = this.kontakter.length, [DELSTEG, vi, pi] = this.lett ? [8, 24, 8] : nk < 130 && this.ledd.reduce((n, l) => n + (l.lite ? 1 : 0), 0) > 12 ? [12, 20, 6] /* lange bånd av lette biter */ : nk < 50 ? [16, 60, 20] : nk < 130 ? [12, 24, 8] : [8, 12, 5]; this._delsteg = DELSTEG; const h = dt / DELSTEG, S = this.S, sam = new Map(); for (const l of this.ledd) l._x = l._y = l._m = 0; if (this.grip) this.grip._x = this.grip._y = 0;
    // Jordskjelv: bordet rister sidelengs. Sett fra bordet er det det samme som at tyngden vipper fram og tilbake.
    const q = this.skjelv; if (q) { q.t = q.t || 0; for (const t of this.ting) if (t.dyn) t.pb.setAwake(true); }
    if (this.vind) { if (this.blaas?.fart !== this.vind.fart || this.blaas.stoff !== this.vind.stoff) this.blaas = new Blaas(this, this.vind); this.blaas.steg(dt); } else if (this.blaas) { this.blaas = null; for (const t of this.ting) t._vind = t._vf = null; }
    if (this.hav) { const h = this.hav; if (!this.sjo || this.sjo.y !== h.y || this.sjo.hoyde !== (h.hoyde || 0) || (h.lengde && this.sjo.lengde !== h.lengde)) this.sjo = new Sjo(this, h); this.sjo.steg(dt); } else if (this.sjo) { this.sjo = null; for (const t of this.ting) t._sjo = null; }
    for (const t of this.ting) if (t.type === 'gubbe') kikk(this, t);
    const skjore = this.lett ? [] : this.ting.filter(t => t.fem && t.mat.rykk && !t.uknuselig), mag = finnMagneter(this); this._bal = this.ting.filter(t => t.loft);
    for (let i = 0; i < DELSTEG; i++) {
      if (mag) magnetsteg(this, h, pl, i === DELSTEG - 1); if (this._bal.length) ballongsteg(this, h, pl);
      if (this.vind) for (const t of this.ting) if (t.dyn && t._vind) { const v = t._vind; t.pb.applyForceToCenter(V(v.fx * S, (v.fy + (v.opp || 0) * Math.max(0, Math.min(1, (this.blaas.topp - t.pb.getPosition().y / S) / (.03 * this.bredde) + .5))) * S), true); t.pb.applyTorque(v.m * S * S, true); }
      if (this.hav) for (const t of this.ting) if (t.dyn && t._sjo) this.sjo.dytt(t, pl);
      for (const t of this.ting) if (t.vri && t.dyn) for (const v of t.vri) { const k = Math.min(1, this.tid / .5); if (v.M) t.pb.applyTorque(v.M * k * S * S, true); if (v.F) { const p = this._ver(t, [v.x, v.y]); t.pb.applyForce(V(0, v.F * k * S), V(p[0] * S, p[1] * S), true); } } // et ytre moment, som fra en nøkkel, eller en kraft rett opp. Settes på rolig
      if (q) { q.t += h; const e = Math.min(1, q.t / .6, Math.max(0, (q.sek - q.t) / .8)); q.ax = q.t >= 0 ? e * q.a * (this.g || 9.81) * Math.sin(6.2832 * q.f * q.t) : 0; this.pw.setGravity(V(-q.ax * S, -this.g * S)); }
      for (const p of this.ting) if (p.type === 'presse') this._presse(p, h); else if (p.type === 'gubbe') gaa(this, p, h);
      for (const t of this.ting) if (t.dyn) { const v = t.pb.getLinearVelocity(); t._fx = v.x; t._fy = v.y; t._fo = t.pb.getAngularVelocity(); }
      for (const l of this.ledd) if (l.fart) { l._t = (l._t || 0) + h; l.pj.setMotorSpeed(-l.fart * Math.min(1, l._t / .7)); l.a.pb.setAwake(true); l.b?.pb?.setAwake(true); } else if (l.k) this._fjaer(l); // motoren starter mykt
      this.pw.step(h, vi, pi); if (!this.lett) this._samle(sam, h); for (const t of this.ting) if (t.mykt) { const v = t.pb.getLinearVelocity(), m = .117 * Math.sqrt(this.bredde) * S; t._my0 ??= t.y; if (t.alder > 1 || t.pb.getPosition().y / S < t._my0 - .08 * this.bredde) t.mykt = false; else if (v.y < -m) t.pb.setLinearVelocity(V(v.x, -m)); } // loddet settes ned, det slippes ikke
      for (const t of skjore) t._ryk = [0, 0, null, 0];
      for (const l of this.ledd) { const f = l.pj.getReactionForce(1 / h); if (skjore.length && l.type === 'tau') for (const [t, s, p] of [[l.a, -1, l.la], [l.b, 1, l.lb]]) if (t?._ryk) { const q = t._ryk, F = Math.hypot(f.x, f.y) / S; q[0] += s * f.x / S; q[1] += s * f.y / S; if (F > q[3]) { q[3] = F; q[2] = p; } } l._x += f.x / S / DELSTEG; l._y += f.y / S / DELSTEG; if (l.type === 'feste') l._m += l.pj.getReactionTorque(1 / h) / S / S / DELSTEG; else if (l.fart) l._m += l.pj.getMotorTorque(1 / h) / S / S / DELSTEG; }
      for (const t of skjore) { const F = Math.hypot(t._ryk[0], t._ryk[1]); if (t.alder > .08 && (F + (t._rykk || 0)) / 2 > t.mat.rykk) t._rykket = t._ryk[2]; t._rykk = F; } /* et rykk på to tusendeler er nok til å knuse et egg */
      if (this.grip) { const f = this.grip.j.getReactionForce(1 / h); this.grip._x += f.x / S / DELSTEG; this.grip._y += f.y / S / DELSTEG; }
    }
    if (q) { q.x = -(q.ax || 0) / (6.2832 * q.f) ** 2; if (q.t >= q.sek) { this.skjelv = null; this.pw.setGravity(V(0, -this.g * S)); } }
    this.tid += dt; for (const t of this.ting) if (t.dyn) { const p = t.pb.getPosition(); t.x = p.x / S; t.y = p.y / S; t.a = t.pb.getAngle(); if (t.alder !== undefined) t.alder += dt; }
    if (this.grip) { const g = this.grip; [g.x, g.y] = this._ver(g.t, g.l); g.fx = g._x; g.fy = g._y; g.F = Math.hypot(g.fx, g.fy); }
    for (const p of this.penner) { const q = this._ver(p.t, p.l), s = p.sti, l = s[s.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > this.bredde * 1.5e-3) { s.push(q); if (s.length > 5000) s.splice(0, 1000); } }
    if (!this.lett) { this._krefter(sam, dt); for (const t of skjore) if (t._rykket && this.ting.includes(t)) { const p = t._rykket; t._rykket = null; t.maks = Math.max(t.maks || 0, 1.2); this.brist(t, t.fem._naermest({ x: p[0], y: p[1] })); } this._slag(); this._spenning(dt); this._brudd(); }
    for (const t of [...this.ting]) if (t.dyn && (t.y < this.bunn || Math.abs(t.x) > (this.vidde || 3 * this.bredde))) { this.hendelser.push({ type: 'ut', ting: t }); this._ut(t); }
  }
  // Fjæra: planck vil ha svingetall, vi vil ha N/m. Den tenker seg en masse langs fjæra, så svingetallet settes ut fra den hver gang.
  _fjaer(l) {
    const S = this.S, p = this._naa(l.a, l.la), q = this._naa(l.b, l.lb), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1e-9, ux = dx / L, uy = dy / L, im = (t, r) => { if (!t?.dyn) return 0; const b = t.pb, I = b.getInertia(), c = b.getPosition(), k = (r[0] * S - c.x) * uy - (r[1] * S - c.y) * ux; return 1 / b.getMass() + (I ? k * k / I : 0); }, w = im(l.a, p) + im(l.b, q); if (!(w > 0)) return; const m = 1 / w; l.pj.setFrequency(Math.sqrt(l.k / m) / 6.283185307); l.pj.setDampingRatio(l.demp ?? .035); for (const t of [l.a, l.b]) if (t?.dyn) t.pb.setAwake(true); l._u = [ux, uy];
  }
  _naa(t, l) { if (!t) return [l[0], l[1]]; const p = t.pb.getPosition(), a = t.pb.getAngle(), c = Math.cos(a), s = Math.sin(a); return [p.x / this.S + c * l[0] - s * l[1], p.y / this.S + s * l[0] + c * l[1]]; }
  refresh() { // spenningen etter en endring i pause: bruk kreftene fra sist, og la formen ordne seg
    this._spenning(.2, true);
  }
  // Gjør et lodd tyngre eller lettere mens det står der
  settKg(t, kg) { const r = t.str; t.pb.setMassData({ mass: kg, center: V(0, 0), I: kg * r * r * (t.type === 'kule' ? .5 : .55) * this.S * this.S }); t.kg = kg; t.pb.setAwake(true); }
  // En liten glipe under det du tegnet, er ikke et fall. Det settes rolig ned.
  settNed() {
    const S = this.S, m = .012 * this.bredde; for (const t of this.ting) { if (!t.dyn || (t.type !== 'del' && t.type !== 'lodd') || !t.flate) continue; let treff = false; for (const p of this.verdensflate(t)[0]) { this.pw.rayCast(V(p[0] * S, p[1] * S), V(p[0] * S, (p[1] - m) * S), f => (f.getBody() === t.pb ? -1 : ((treff = true), 0))); if (treff) break; } if (treff) { t.mykt = true; t._my0 = undefined; } }
  }
  _presse(p, h) {
    const S = this.S, d = p.retning, kon = p._kon; if (p.tilstand === 'ferdig') { p.pb.setLinearVelocity(V(0, 0)); return; }
    if (p.tilstand === 'ned') { const l = this.bredde * .06, c = p.pb.getWorldPoint(V(0, -this.bredde * .025 * S)); let g = 1; for (const u of [-.45, 0, .45]) { const x = c.x - d[1] * p.bredde * u * S, y = c.y + d[0] * p.bredde * u * S; this.pw.rayCast(V(x, y), V(x + d[0] * l * S, y + d[1] * l * S), (f, q, n, a) => (f.getBody() === p.pb ? -1 : (g = Math.min(g, a), a))); } const v = this.bredde * (.012 + .148 * Math.max(0, g - .02)) * S; p.pb.setLinearVelocity(V(d[0] * v, d[1] * v)); if (kon) { p.tilstand = 'last'; p.pb.setLinearVelocity(V(0, 0)); p.pb.setLinearDamping(30); p.pb.setMassData({ mass: p.kg * 20, center: V(0, 0), I: p.pb.getInertia() * 20 }); /* lett når den kommer, tung når den trykker, så den ikke dirrer */ } return; }
    p._fri = kon ? 0 : (p._fri || 0) + h; if (p._fri > .08) { if (p._fri > 1.2) p.tilstand = 'ferdig'; const F = Math.max(p.F, p.kg * this.g * .05 + p.rate * .02); p.pb.applyForceToCenter(V(d[0] * F * S, d[1] * F * S), true); return; }
    p.F = Math.min(p.maks, p.F + p.rate * h); p.pb.applyForceToCenter(V(d[0] * p.F * S, d[1] * p.F * S), true);
  }
  // Lette ting under veldig stor last får større treghet, men samme tyngde. I ro er kreftene de samme, og regningen blir stabil.
  _knuter() { // hvilke ting som deler knutepunkt
    this._ikke.clear(); const B = this.ledd.filter(l => l.type !== 'tau'), r = this.boltR * 1.6, P = B.map(l => this._ver(l.a, l.la)); for (let i = 0; i < B.length; i++) for (let j = i; j < B.length; j++) if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < r) for (const a of [B[i].a, B[i].b]) for (const b of [B[j].a, B[j].b]) if (a && b && a !== b && a.type !== 'fast' && b.type !== 'fast') this._ikke.add(a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id); this._knutet = this.ledd.length + '|' + (this.ledd.at(-1)?.id || 0);
  }
  _treghet() { const mot = new Map(); for (const l of this.ledd) for (const [p, q] of [[l.a, l.b], [l.b, l.a]]) if (p?.fem && q?.dyn) mot.set(p, Math.max(mot.get(p) || 0, q.kg)); for (const g of this.ting) if (g.type === 'gubbe') for (const t of this.ting) if (t.fem && !t.fritt && Math.hypot(g.x - t.x, g.y - t.y) < t.bbox * .55 + 1.3 * g.str) mot.set(t, Math.max(mot.get(t) || 0, 5 * g.kg)); /* han er på vei opp på den: den må være treg før foten settes ned */ const D = this.kontakter.length > 130 ? 8 : 60; /* i store hauger er det færre runder å fordele kreftene på */ let tak = this.grip ? this.grip.F / (this.g || 1) : 0; for (const t of this.ting) if (t.dyn) tak += t.kg + (t.F || 0) / (this.g || 1); // ingenting bærer mer enn alt som finnes
    for (const t of this.ting) if (t.fem) { const v = t.pb.getLinearVelocity(), k = this.g && t.areal > (this.bredde * .02) ** 2 && Math.hypot(v.x, v.y) < 6 ? Math.max(Math.min(tak, sum(t.laster) / 2 / this.g), mot.get(t) || 0) / (t.kg * D) : 0, q = k < 1.5 ? 1 : Math.min(1024, Math.max((t._tregt || 1) * 4, 2 * (mot.get(t) || 0) / (t.kg * 60)), 2 ** (Math.round(Math.log2(k) * 2) / 2)); if (q !== (t._tregt || 1)) { t._tregt = q; t.pb.setMassData({ mass: t.kg * q, center: V(0, 0), I: t.fem.J * t.t * t.mat.rho * this.S * this.S * q }); t.pb.setGravityScale(1 / q); } } }
  _samle(sam, h) {
    const S = this.S; for (const t of this.ting) if (t.type === 'presse') t._kon = false;
    const alle = [], truffet = new Map(), hopp = new Set(); // hopp: støtet regnes for seg i _slag, og skal ikke telle som jevn last
    for (let c = this.pw.getContactList(); c; c = c.getNext()) {
      if (!c.isTouching() || !c.isEnabled()) { c._i = false; continue; } const m = c.getManifold(), a = c.getFixtureA().t, b = c.getFixtureB().t, W = c.getWorldManifold(null); if (!W || !a || !b) continue; let opp = 0; for (let i = 0; i < m.pointCount; i++) opp += m.points[i].normalImpulse; if (Math.abs(W.normal.y) < .3) opp = 0; /* å streife en vegg er ikke å stå */ if (opp > 0 && (a.mykt || b.mykt)) a._satt = b._satt = this.tid + .15; const rolig = (a._satt > this.tid || b._satt > this.tid) && [a, b].every(t => !t.dyn || t._satt > this.tid || Math.hypot(t._fx || 0, t._fy || 0) < .05 * Math.sqrt(this.bredde) * S); if (opp > 0) { if (a.mykt && !b.mykt) a.mykt = false; else if (b.mykt && !a.mykt) b.mykt = false; } /* det som står på noe som står, er satt ned */ if (a.type === 'presse') a._kon = true; if (b.type === 'presse') b._kon = true;
      const ny = !c._i; c._i = true; let E = 0, J = 0, X = 0, Y = 0; const n = W.normal;
      for (let i = 0; i < m.pointCount; i++) { const q = m.points[i], x = W.points[i].x, y = W.points[i].y, o = { c, i, a, b, x, y, nx: n.x, ny: n.y, jn: q.normalImpulse, jt: -q.tangentImpulse }; alle.push(o); if (ny && o.jn > 0) { const v = fart(a, x, y, n, S) - fart(b, x, y, n, S); if (v > 0) { E += .5 * o.jn * v; J += o.jn; X += x * o.jn; Y += y * o.jn; } } }
      const pr = a.type === 'presse' ? a : b.type === 'presse' ? b : null; if (pr) { if (pr._rørt === undefined || pr._rørt === null) pr._rørt = this.tid; if (this.tid - pr._rørt < .07) { hopp.add(a); hopp.add(b); } } /* pressa legger seg inntil. Dunket er ikke en del av prøven */
      else if (J > 0 && 2 * E / J > this._minSlag && rolig) { hopp.add(a); hopp.add(b); } /* satt rolig ned: ikke noe støt */ else if (J > 0 && 2 * E / J > this._minSlag) { hopp.add(a); hopp.add(b); const hit = { E: E / S / S, J: J / S, x: X / J / S, y: Y / J / S }; for (const t of [a, b]) { t._truffet = this.tid; const g = truffet.get(t); if (g) { g.E += hit.E; g.J += hit.J; } else { const o = t === a ? b : a, p = o.pb.getPosition(); truffet.set(t, { t, ...hit, o, ox: p.x / S, oy: p.y / S, oa: o.pb.getAngle(), ov: [o._fx, o._fy, o._fo] }); } } }
    }
    for (const [t, g] of truffet) if (t.dyn && (!t._stot || t._stot.E < g.E)) { t._stot = g; if (t.fem) { t._stot.L = alle.filter(o => (o.a === t || o.b === t) && o.jn > 0).map(o => { const sg = o.b === t ? 1 : -1, l = this._lokNaa(t, o.x / S, o.y / S), fx = sg * (o.nx * o.jn - o.ny * o.jt) / S, fy = sg * (o.ny * o.jn + o.nx * o.jt) / S; const k = paaKant(t, l); return { x: k[0], y: k[1], fx: l[2] * fx - l[3] * fy, fy: l[3] * fx + l[2] * fy, w: this.lapp }; }); } }
    // Planck bytter av og til rekkefølgen på punktene, så de kjennes igjen på plasseringen
    for (const o of alle) { const { c, a, b } = o, x = o.x / S, y = o.y / S; let L = sam.get(c), e = null; if (!L) sam.set(c, L = []); for (const q of L) if (Math.hypot(q.x - x, q.y - y) < this.lapp * .8 && (!e || Math.hypot(q.x - x, q.y - y) < Math.hypot(e.x - x, e.y - y))) e = q;
      if (!e) L.push(e = { a, b, fn: 0, ft: 0, c, hopp: 0, mu: c.getFriction(), slag: 'k', w: this.lapp, x, y, nx: o.nx, ny: o.ny, _v: 0 }); if ((a.dyn && hopp.has(a)) || (b.dyn && hopp.has(b))) e.hopp++; else { e.fn += o.jn / h / S; e.ft += o.jt / h / S; } const v = o.jn + 1e-12; e._v += v; e.x += (x - e.x) * v / e._v; e.y += (y - e.y) * v / e._v; e.nx = o.nx; e.ny = o.ny; }
  }
  _lokNaa(t, x, y) { const p = t.pb.getPosition(), a = -t.pb.getAngle(), c = Math.cos(a), s = Math.sin(a), dx = x - p.x / this.S, dy = y - p.y / this.S; return [c * dx - s * dy, s * dx + c * dy, c, s]; }
  // Et støt: energien i støtet blir til bøyning i materialet. Kraften som skal til for det, avgjør om noe ryker.
  // Hvor mye det myke på den andre sida trykkes sammen av de samme kreftene. Kraften sprer seg utover innover i det,
  // så 1/k = ln(1 + dybde/bredde)/(E·t). Isopor og gummi demper slaget for det som treffer dem, og mer jo tykkere de er
  _gir(t, o, L) {
    let fx = 0, fy = 0, x = 0, y = 0; for (const l of L) { fx += l.fx; fy += l.fy; x += l.x / L.length; y += l.y / L.length; } const F = Math.hypot(fx, fy); if (!(F > 0)) return 0; const c = Math.cos(t.a), s = Math.sin(t.a), nx = -(c * fx - s * fy) / F, ny = -(s * fx + c * fy) / F, [px, py] = this._ver(t, [x, y]), b = .15 * t.bbox, d = o.bbox / 60, inn = q => this._i(o, px + nx * q, py + ny * q); let a = 0; while (a < .06 * this.bredde && !inn(a)) a += d; let h = d; while (h < o.bbox && inn(a + h)) h += d; /* den kan alt ha sprettet litt unna */ return F * F * Math.log(1 + h / b) / (o.mat.E * o.t) * (1 + Math.max(o.mat.sprett, t.mat.sprett)); // støttallet er alt med i J, men spretten kommer etter at det er trykt mest sammen
  }
  _slag() {
    for (const t of [...this.ting]) { const g = t._stot; if (!g) continue; t._stot = null; let F = g.J / .004;
      if (t.mat?.duktil && g.o?.dyn && g.ov) { const S2 = this.S ** 2, fart2 = b => { const v = b.getLinearVelocity(); return (v.x ** 2 + v.y ** 2) / S2; }; g.E = Math.max(g.E, .5 * g.o.kg * ((g.ov[0] ** 2 + g.ov[1] ** 2) / S2 - fart2(g.o.pb)) - .5 * t.kg * fart2(t.pb)); } /* stål får hele energien, også den som kommer i løpet av de neste små stegene */
      if (t.fem && g.L?.length) {
        const f = t.fem, r = f.solve(g.L), iu = 1 / (t.t * t.mat.E), it = 1 / t.t; let W = 0; for (const l of g.L) { const u = f.sample(r.u, 2, l.x, l.y) || nodeU(f, r.u, l.x, l.y); W += (l.fx * u[0] + l.fy * u[1]) * iu; } if (g.o?.loft) W *= 400; /* en ballong gir etter mye mer enn noe annet */ W = Math.max(W, 1e-30); /* et slag uten bøyning gir null, og avrundingen kan gjøre det til litt under */ const mykt = g.o?.fem && g.o.mat.E < 1e8 && g.o !== t ? Math.sqrt(W / (W + this._gir(t, g.o, g.L))) : 1;
        const k = mykt * Math.min(Math.sqrt(.55 * 2 * g.E / Math.max(W, 1e-30)), Math.sqrt(t.mat.E / t.mat.rho) / (1.5 * t.bbox)); F = k * g.J; let m = 0, mi = 0; const s = r.s; t.laster_ = t.laster; t.laster = g.L; const nær = this._naer(t); t.laster = t.laster_; for (let i = 0; i < f.n; i++) { const a = s[3 * i] *= k * it, b = s[3 * i + 1] *= k * it, c = s[3 * i + 2] *= k * it; let v = utnyttelse(t.mat, a, b, c); if (nær && nær[i]) v *= .5; if (v > m) { m = v; mi = i; } } for (const h of f.hakk) { const v = principal(s[3 * h.i], s[3 * h.i + 1], s[3 * h.i + 2])[0] * h.k / hakkfast(t.mat, h.rho); if (v > m) { m = v; mi = h.i; t.hakket = v; } }
        const syn = Math.min(1, .9 / Math.max(m, 1e-9)); for (let i = 0; i < s.length; i++) t.s[i] += s[i] * syn; for (let i = 0; i < r.u.length; i++) t.u[i] += r.u[i] * k * iu * syn * .5; t.rev++;
        const El = .5 * k * k * W, kan = m > 1 && t.alder > .08 && !t.uknuselig && !this.uknuselig, tok = kan && t.mat.duktil ? slaa(this, t, s, El * (1 - 1 / (m * m))) : 0; if (tok === 1 && g.o?.dyn && g.ov) { const f = Math.sqrt(Math.max(0, 1 - El / (.55 * Math.max(g.E, 1e-30)))) * g.o.kg / (g.o.kg + t.kg), v = g.o.pb.getLinearVelocity(); if (f > .1) g.o.pb.setLinearVelocity(V(v.x + (g.ov[0] - v.x) * f, v.y + (g.ov[1] - v.y) * f)); } /* noe tynt rekker ikke å ta imot alt på én gang. Resten har kula fortsatt */ if (kan && tok < 1 && t.alder > .08 && !t.uknuselig && !this.uknuselig && t.areal > (this.bredde * .02) ** 2) { t._s.set(s); t.maks = Math.min(m, 4); t.kraft = Math.max(t.kraft || 0, F); this.hendelser.push({ type: 'stot', x: g.x, y: g.y, F, mat: t.mat, tung: t.kg }); const ev = this.brist(t, mi); ev.stot = true; if (g.o?.dyn) { ev.mot = [[g.o, this._lok(t, [g.x, g.y])]]; ev.traff = [g.o, g.ox, g.oy, g.oa]; } ev.laster = g.L.map(l => ({ ...l, fx: l.fx * k, fy: l.fy * k }));
          // Røk den, stoppet den ikke det som traff den. Bare energien som gikk med til å knekke den, er borte, og litt bevegelse følger med bitene
          if (g.o?.dyn && g.ov) { const f = Math.sqrt(Math.max(0, 1 - El * (1 / (m * m) + tok * (1 - 1 / (m * m))) / Math.max(g.E, 1e-30))) * g.o.kg / (g.o.kg + .5 * t.kg), v = g.o.pb.getLinearVelocity(), om = g.o.pb.getAngularVelocity(); g.o.pb.setLinearVelocity(V(v.x + (g.ov[0] - v.x) * f, v.y + (g.ov[1] - v.y) * f)); g.o.pb.setAngularVelocity(om + (g.ov[2] - om) * f); const H = f > .4 ? ev.biter.filter(n => this.ledd.some(l => l.a === n || l.b === n)) : []; this._forbi = this._forbi.filter(s => s.til > this.tid); if (H.length) this._forbi.push({ o: g.o.id, b: new Set(H.map(n => n.id)), til: this.tid + .14 }); } continue; }
      }
      if (!t._sist || this.tid - t._sist > .06) { t._sist = this.tid; if (!(t.gruppe && t.type === 'hjul')) this.hendelser.push({ type: 'stot', x: g.x, y: g.y, F, mat: t.mat, tung: t.kg, del: t, mot: g.o, E: g.E }); } }
  }
  _krefter(sam, dt) {
    const kon = []; for (const L of sam.values()) for (const e of L) { const n = Math.max(1, this._delsteg - e.hopp); e.fn /= n; e.ft /= n; if (e.fn > 0) kon.push(e); }
    for (const l of this.ledd) {
      if (l.type === 'tau') { const p = this._ver(l.a, l.la), q = this._ver(l.b, l.lb); l.p = p; l.q = q; const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (p[0] - q[0]) / L, ny = (p[1] - q[1]) / L, F = l.k ? l._x * -nx + l._y * -ny > 0 ? -Math.hypot(l._x, l._y) : Math.hypot(l._x, l._y) : Math.hypot(l._x, l._y); l._k = { slag: 'tau', ...(l.k && { fjaer: true }), a: l.a, b: l.b, x: p[0], y: p[1], x2: q[0], y2: q[1], nx, ny, fn: F, w: this.boltR }; if (F > 0 || (l.k && F)) kon.push(l._k); }
      else { [l.x, l.y] = this._ver(l.a, l.la); l._k = { slag: l.type, a: l.a, b: l.b, x: l.x, y: l.y, nx: 0, ny: 0, fx: l._x, fy: l._y, m: l._m, ...(l.fart && { motor: true }), w: this.boltR * (l.lite ? .5 : l.type === 'feste' ? 1.9 : l.fart ? 1.5 : 1) }; kon.push(l._k); }
    }
    this.fordelt = this.elastisk === false ? 0 : fordel(kon, this);
    for (const l of this.ledd) if (l.type === 'tau') l.F = l._k.fn; else { l.fx = l._k.fx; l.fy = l._k.fy; l.m = l._k.m; }
    this._last = kon; this._gjorLaster(kon); if (this._bal?.length) smell(this, kon);
  }
  _gjorLaster(kon) {
    for (const t of this.ting) if (t.fem) t.laster = []; const legg = (t, p, fx, fy, w, inni, m, mot, motor) => { if (!t?.fem || !(Math.hypot(fx, fy) + Math.abs(m || 0) > 0)) return; const q = this._lok(t, p), c = Math.cos(-t.a), s = Math.sin(-t.a); t.laster.push({ x: q[0], y: q[1], fx: c * fx - s * fy, fy: s * fx + c * fy, w, inni, m, mot: mot === LOS ? null : mot?.dyn ? mot.id : 0, ...(motor && { motor: true }) }); };
    this.kontakter = []; const par = new Map(); for (const e of kon) if (e.slag === 'k') { const g = par.get(e.c); g ? g.push(e) : par.set(e.c, [e]); this.kontakter.push({ x: e.x, y: e.y, fx: e.nx * e.fn - e.ny * e.ft, fy: e.ny * e.fn + e.nx * e.ft, a: e.a, b: e.b }); }
    for (const g of par.values()) {
      let P = g; if (g.length === 2) { // flate mot flate: trykket fordeles lineært, som under et fundament
        const [p, q] = g, F = p.fn + q.fn, T = p.ft + q.ft, d = Math.hypot(q.x - p.x, q.y - p.y); if (F > 0 && d > this.lapp * 1.5) { const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, e = q.fn / F * d; let a = 0, b = d, qa, qb; if (e < d / 3) { b = Math.max(3 * e, this.lapp); qa = 2; qb = 0; } else if (e > 2 * d / 3) { a = d - Math.max(3 * (d - e), this.lapp); qa = 0; qb = 2; } else { qa = 4 - 6 * e / d; qb = 6 * e / d - 2; } const n = Math.min(24, Math.max(2, Math.ceil((b - a) / this.lapp))); P = []; let sm = 0; for (let i = 0; i < n; i++) { const s = (i + .5) / n, r = (qa + (qb - qa) * s) / n; sm += r; P.push({ ...p, x: p.x + ux * (a + (b - a) * s), y: p.y + uy * (a + (b - a) * s), r }); } for (const o of P) { o.fn = F * o.r / sm; o.ft = T * o.r / sm; } } }
      for (const e of P) { const fx = e.nx * e.fn - e.ny * e.ft, fy = e.ny * e.fn + e.nx * e.ft; legg(e.b, [e.x, e.y], fx, fy, e.w, undefined, undefined, e.a); legg(e.a, [e.x, e.y], -fx, -fy, e.w, undefined, undefined, e.b); }
    }
    for (const e of kon) if (e.slag === 'tau') { legg(e.a, [e.x, e.y], -e.nx * e.fn, -e.ny * e.fn, e.w, true, undefined, LOS); legg(e.b, [e.x2, e.y2], e.nx * e.fn, e.ny * e.fn, e.w, true, undefined, LOS); } else if (e.slag !== 'k') { legg(e.b, [e.x, e.y], e.fx, e.fy, e.w, true, e.m, e.a, e.motor); legg(e.a, [e.x, e.y], -e.fx, -e.fy, e.w, true, -e.m, e.b, e.motor); }
    if (this.vind) for (const t of this.ting) if (t.fem && t._vind) for (const p of t._vind.pkt) { legg(t, p, p[2], p[3], this.blaas.v.dx * 1.5, undefined, undefined, LOS); const l = t.laster.at(-1); if (l) l.strom = true; }
    if (this.hav) for (const t of this.ting) if (t.fem && t._sjo) for (const p of t._sjo.pkt) { legg(t, p, p[2], p[3], this.sjo.dx * 2, undefined, undefined, LOS); const l = t.laster.at(-1); if (l) l.strom = true; }
    if (this._mag?.length) magnetlaster(this, legg, LOS);
    for (const t of this.ting) if (t.vri && t.fem && t.dyn) for (const v of t.vri) { const k = Math.min(1, this.tid / .5); legg(t, this._ver(t, [v.x, v.y]), 0, (v.F || 0) * k, v.w || this.boltR, true, (v.M || 0) * k, LOS); }
    if (this.grip) legg(this.grip.t, [this.grip.x, this.grip.y], this.grip.fx, this.grip.fy, this.boltR, true, undefined, LOS);
    this.baere?.(); // «Ut på tur» legger lasten på de nærmeste støttene
    for (const t of this.ting) if (t.fem) t.kraft = Math.max((t.kraft || 0) * .97, sum(t.laster) / 2); // kraften gjennom tingen, husker toppen litt
  }
  _spenning(dt, alt) {
    const D = this.ting.filter(t => t.fem), t0 = na(), k = Math.min(1, 1 - Math.exp(-dt / .028)); this._tur = (this._tur || 0) + 1; let regnet = 0;
    for (let q = 0; q < D.length; q++) {
      const t = D[(q + this._tur) % D.length], vaken = t.pb.isAwake(), ro = (!vaken && t._ro > 40 && !t._ny) || (t._satt > this.tid && !alt); /* mens noe settes ned, venter vi til kreftene er i ro */ if (!ro && (alt || t._ny || regnet < 5 /* svaret skal ikke avhenge av hvor rask maskinen er */ || (this.tilf ? regnet < 8 : na() - t0 < this.budsjett))) { regnet++;
        const om = t.pb.getAngularVelocity(); if (t.mat.duktil && t.laster && this.ledd.length > 1) tvang(this, t); t.fem.solve(t.laster || [], om * om * t.mat.rho * t.t, t.raa, t.pl?.e, t.t * t.mat.E); const it = 1 / t.t, iu = 1 / (t.t * t.mat.E), { u, s } = t.raa; for (let i = 0; i < s.length; i++) s[i] *= it; for (let i = 0; i < u.length; i++) u[i] *= iu; this._knekk(t, dt); t._ny = false; t._klar = true; if (t.mat.duktil && !alt && t.alder > .1 && !t.uknuselig && !this.uknuselig) flyt(this, t, om * om * t.mat.rho * t.t);
      } if (!t._klar || (t._ro > 40 && !vaken)) continue; t._ro = vaken ? 0 : (t._ro || 0) + 1;
      const n = t.fem.n, S = t._s, U = t._u, rs = t.raa.s, ru = t.raa.u, m = t.mat; if (alt && !(t.alder > 0)) { S.set(rs); U.set(ru); }
      let maks = 0, mi = 0; const ks = m.skjult ? 1 : k; /* et egg tåler ikke engang et kort rykk */ for (let i = 0; i < 3 * n; i++) S[i] += (rs[i] - S[i]) * ks; for (let i = 0; i < 2 * n; i++) U[i] += (ru[i] - U[i]) * ks;
      const nær = this._naer(t); for (let i = 0; i < n; i++) { const a = S[3 * i], b = S[3 * i + 1], c = S[3 * i + 2]; let v = utnyttelse(m, a, b, c); if (nær && nær[i]) v *= a + b < 0 ? .35 : nær[i] & 2 ? 1 - .4 * Math.min(1, 5 * t._np[i] / (Math.abs(a + b) || 1)) : 1; /* rett under en last er formelen for streng, men bare når lasten trykker hardt mot det spenningen er. En rad med lette lodd skal ikke gjøre bjelken sterkere */ if (v > maks) { maks = v; mi = i; } } t.hakket = 0; for (const h of t.fem.hakk) { const v = principal(S[3 * h.i], S[3 * h.i + 1], S[3 * h.i + 2])[0] * h.k / hakkfast(m, h.rho); if (v > maks) { maks = v; mi = h.i; t.hakket = v; } } t.maks = maks; t.maksPunkt = mi; t.bruk = Math.min(1, Math.max(maks, t.knekk || 0));
      // Det du ser, svinger litt rundt det riktige svaret, som en fjær
      const om0 = 46, z = .3, N = 2, hh = Math.min(dt, 1 / 30) / N, kk = om0 * om0 * hh, dd = Math.exp(-2 * z * om0 * hh), { s, u, _vs: vs, _vu: vu } = t; if (alt) { s.set(S); u.set(U); vs.fill(0); vu.fill(0); } else for (let r = 0; r < N; r++) { for (let i = 0; i < 3 * n; i++) { vs[i] = (vs[i] + (S[i] - s[i]) * kk) * dd; s[i] += vs[i] * hh; } for (let i = 0; i < 2 * n; i++) { vu[i] = (vu[i] + (U[i] - u[i]) * kk) * dd; u[i] += vu[i] * hh; } }
      let um = 0; for (let i = 0; i < 2 * n; i++) um = Math.max(um, Math.abs(U[i])); let g = t._g * this.forstorr * this.vist; if (t.pl && g > 1) g = 1 + (g - 1) * Math.exp(-t.pl.flytt / (.006 * t.bbox)); /* har den bøyd seg på ordentlig, trenger vi ikke overdrive lenger */ t.ganger = um * g > .07 * t.bbox ? .07 * t.bbox / um : g; t.rev++;
      if (maks > .8 && dt < .1 && this.tid - (t._knirk || -9) > .9 - .6 * Math.min(1, (maks - .8) * 5)) { t._knirk = this.tid; const p = this._ver(t, [t.fem.x[mi], t.fem.y[mi]]); this.hendelser.push({ type: 'knirk', x: p[0], y: p[1], bruk: maks, mat: m }); }
    }
    this._pass();
  }
  // Knekking: slanke ting i trykk bøyer ut til siden, enten det er en hel søyle eller ett skråstag i et fagverk. Nær knekklasten
  // vokser utbøyningen som 1/(1 − last/knekklast), og spenningen fra den legges til (Perry–Robertson). Over knekklasten gir den etter.
  _knekk(t, dt) {
    t.knekk = 0; t._kl = null; if (t._boyd > .12 * t.bbox) return; /* er den alt godt bøyd, regnes resten med formen den har fått */ const f = t.fem, L = t.laster, m = t.mat, o = this._holdere(t); if (!o) { t._kf = null; return; } let { a, b } = o; const { F, innspent } = o; let fot = innspent ? [] : [...(o.svai ? [{ ...b, langs: true }] : []), ...this._fotter(t, a, b, Math.hypot(b.x - a.x, b.y - a.y))];
    // Et svar holder lenge: når bare lasten vokser, vokser mu like mye. Et nytt, helt friskt søk gjøres nå og da, for et annet stag kan ha tatt over
    let k = t._kf; if (k && (k.innspent !== innspent || k.x.length !== 2 * f.n || Math.hypot(k.ax - a.x, k.ay - a.y) + Math.hypot(k.bx - b.x, k.by - b.y) > .06 * t.bbox || (k.fot ? !fot.length : fot.length))) k = null;
    const friskt = !k || k.nr >= 40 || (k.mu < .25 && F > 1.6 * k.F) || F > 4 * k.F; if (k && !friskt && k.mu * F / k.F < .12) { k.nr++; return; } if (!friskt) { ({ a, b, fotter: fot } = k); } /* det forrige svaret hører til de punktene det ble regnet med. Flytter holdet seg litt, venter vi til neste friske søk */
    const sE = t._sE && t._sE.length === 3 * f.n ? t._sE : (t._sE = new Float32Array(3 * f.n)); for (let i = 0; i < sE.length; i++) sE[i] = t.raa.s[i] / m.E;
    let start = k; if (friskt) { const x = new Float64Array(2 * f.n), l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l; for (let i = 0; i < f.n; i++) { const q = ((f.x[i] - a.x) * ny - (f.y[i] - a.y) * nx) / l, v = .2 * Math.sin(Math.PI * q); x[2 * i] = v * nx + stoy(2 * i) + (k ? k.x[2 * i] : 0); x[2 * i + 1] = v * ny + stoy(2 * i + 1) + (k ? k.x[2 * i + 1] : 0); } start = { x }; }
    const r = f.knekkform(sE, a, b, { innspent, fot, start, m: friskt ? 9 : 2 }); if (!r) { t._kf = null; return; } t._kf = { x: r.x, kx: r.kx, mu: r.mu, F, ax: a.x, ay: a.y, bx: b.x, by: b.y, innspent, fot: !!fot.length, nr: friskt ? 0 : k.nr + 1, a, b, fotter: fot }; if (!(r.mu > .05)) return;
    // Hvor langt er det som bøyer seg? For en halv sinusbølge er lengden 5,5 ganger spredningen av utslaget
    const { x, kx, mu, topp } = r, u = t.raa.u; let W = 0, X = 0, Y = 0, V = 0, cu = 0, cx = 0; for (let i = 0; i < f.n; i++) { const w = f.m1[i] * (x[2 * i] ** 2 + x[2 * i + 1] ** 2); W += w; X += w * f.x[i]; Y += w * f.y[i]; cu += kx[2 * i] * u[2 * i] + kx[2 * i + 1] * u[2 * i + 1]; cx += kx[2 * i] * x[2 * i] + kx[2 * i + 1] * x[2 * i + 1]; } X /= W; Y /= W; for (let i = 0; i < f.n; i++) V += f.m1[i] * (x[2 * i] ** 2 + x[2 * i + 1] ** 2) * ((f.x[i] - X) ** 2 + (f.y[i] - Y) ** 2);
    const l0 = 5.5 * Math.sqrt(V / W), hel = innspent || o.svai || (l0 > .8 * r.L && Math.hypot(X - (a.x + b.x) / 2, Y - (a.y + b.y) / 2) < .25 * r.L), l = Math.min(hel && !o.svai ? r.L : t.bbox, l0); let c = cx > 0 ? cu / cx : 0; if (c < -1e-4 * l) { c = -c; for (let i = 0; i < x.length; i++) { x[i] = -x[i]; kx[i] = -kx[i]; } }
    // Bare en liten del av formen? Da er endene der staget begynner og slutter, ikke der hele tingen holdes
    let A0 = { ...a }, B0 = { ...b }; if (!hel) { const e = [x[2 * topp], x[2 * topp + 1]], q = Math.hypot(...e) || 1, h = l / 2, P = s => { const i = f._naermest({ x: f.x[topp] - s * h * e[1] / q, y: f.y[topp] + s * h * e[0] / q }); return { x: f.x[i], y: f.y[i], w: f.h }; }; A0 = P(-1); B0 = P(1); }
    const A = Math.min(.1 * l, (.002 * l + Math.abs(c)) * mu / Math.max(.02, 1 - mu)); t.knekk = mu; t._kx = x; t._kl = { a: A0, b: B0, A, innspent, topp, lokal: !hel, svai: !!o.svai && Math.abs(x[2 * f._naermest(L.find(l => l.mot !== 0) || a)]) + Math.abs(x[2 * f._naermest(L.find(l => l.mot !== 0) || a) + 1]) > .5 }; t._over = mu > 1.03 ? (t._over || 0) + dt : 0; const sm = t._sm && t._sm.length === 3 * f.n ? t._sm : (t._sm = new Float32Array(3 * f.n)); f.stress(x, sm); for (let i = 0; i < u.length; i++) u[i] += A * x[i]; for (let i = 0; i < sm.length; i++) t.raa.s[i] += A * m.E * sm[i];
  }
  // Står den på flere bein uten noe som stiver av, svaier hele bordet over ende lenge før hvert bein knekker. I verdenen holdes lasten på
  // plass sidelengs, så dette er et svar på «hva om den ikke ble det?». mu: last delt på lasten den svaier ved, x: bevegelsen.
  svai(t) {
    const s = this._svaifot(t); if (!s) return null; const { a, b, d, c, q } = s, f = t.fem, S = f.solve(t.laster).s, k = 1 / (t.t * t.mat.E); for (let i = 0; i < S.length; i++) S[i] *= k; const x = new Float64Array(2 * f.n), h = Math.max(1e-9, t.bbox); for (let i = 0; i < f.n; i++) { const y = (f.x[i] - a.x) * q + (f.y[i] - a.y) * c; x[2 * i] = c * y / h + .05 * stoy(2 * i); x[2 * i + 1] = -q * y / h + .05 * stoy(2 * i + 1); }
    const r = f.knekkform(S, a, b, { fot: [{ ...b, langs: true }, ...this._fotter(t, a, b, d)], start: { x }, m: 10 }); return r && r.mu > 0 ? { mu: r.mu, x: r.x, kg: s.kg, last: s.last } : null;
  }
  // De to ytterste beina til noe som står fritt på gulvet med last på toppen. null når noe annet holder igjen, eller når den står på én fot
  _svaifot(t) {
    const L = t.laster, f = t.fem; if (!f || !L || L.length < 3 || t.bbox < 9 * f.tykk) return null; const c = Math.cos(t.a), q = Math.sin(t.a), opp = l => q * l.fx + c * l.fy, bort = l => Math.abs(c * l.fx - q * l.fy); if (L.some(l => l.mot === null || (l.mot === 0 && l.inni))) return null; // bolter og tau holder den
    const F = L.reduce((s, l) => s + Math.max(0, -opp(l)), 0), fot = L.filter(l => l.mot === 0 && opp(l) > .04 * F), last = L.filter(l => l.mot !== 0); if (!last.length || L.some(l => l.mot === 0 && bort(l) > .6 * Math.max(opp(l), .1 * F))) return null; let a = null, b = null, d = 0; for (const p of fot) for (const r of fot) { const e = Math.hypot(r.x - p.x, r.y - p.y); if (e > d) { d = e; a = p; b = r; } } if (!a || d < .1 * t.bbox) return null;
    const m = [(a.x + b.x) / 2, (a.y + b.y) / 2], o = .02 * t.bbox; if (G.inside(t.flate, m[0] + q * o, m[1] + c * o)) return null; return { a, b, d, c, q, last, kg: last.reduce((s, l) => s + Math.max(0, -opp(l)), 0) / (this.g || 9.81) }; // én bred fot er ikke to bein
  }
  // Hva holder tingen igjen når den vil ut til siden? a står i ro, og b kan ikke gå på tvers av linja mellom dem.
  _holdere(t) {
    let L = t.laster; if (L?.some(l => l.strom)) L = L.filter(l => !l.strom); /* vann og vind trykker, men holder ingenting fast */ if (!L || L.length < 2 || t.tann || t.bbox < 9 * t.fem.tykk) return null; let F = 0; for (const l of L) F = Math.max(F, Math.hypot(l.fx, l.fy)); if (!(F > 0)) return null; if (this.fri) { const s = this._svaifot(t); if (s) return { a: s.a, b: s.b, F, innspent: false, svai: true }; } const st = L.filter(l => Math.hypot(l.fx, l.fy) > .12 * F), fjernest = P => { let a = null, b = null, d = 0; for (const p of P) for (const q of P) { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e > d) { d = e; a = p; b = q; } } return a && d > .04 * t.bbox ? { a, b } : null; };
    // To bolter i noe som står fast, holder den helt
    const bolter = fjernest(L.filter(l => l.inni && l.mot === 0)); if (bolter) { const { a, b } = bolter, d = Math.hypot(b.x - a.x, b.y - a.y); if (d > .18 * t.bbox) return { a, b, F, innspent: false }; /* sitter de tett, er de en innspenning. Skulle de to punktene alene holdt igjen vridningen, ble hver liten feil mange ganger større ute i enden */ const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, mot: a.mot }, u = L.reduce((p, l) => (Math.hypot(l.x - m.x, l.y - m.y) > Math.hypot(p.x - m.x, p.y - m.y) ? l : p), a); return Math.hypot(u.x - m.x, u.y - m.y) > .02 * t.bbox ? { a: { ...a, ...m, w: Math.max(a.w || 0, d / 2) }, b: u, F, innspent: true } : null; }
    let a = null, b = null, best = 0; for (const p of st) for (const q of st) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), tr = Math.min(p.fx * dx + p.fy * dy, -q.fx * dx - q.fy * dy); if (tr > .3 * d * Math.max(Math.hypot(p.fx, p.fy), Math.hypot(q.fx, q.fy)) && d > best) { best = d; a = p; b = q; } } // et par som virkelig trykker mot hverandre
    const fe = st.find(l => !l.motor && l.m !== undefined && Math.abs(l.m) > 0); if (a && best >= t.bbox * .35) { const innspent = !!fe && st.every(l => l === fe || Math.hypot(l.x - fe.x, l.y - fe.y) > t.bbox * .2) && !st.some(l => l !== fe && l.inni); if (innspent) return { a: fe, b: a === fe ? b : a, F, innspent }; if (a.mot && !b.mot) [a, b] = [b, a]; return { a, b, F, innspent: false }; }
    // Ellers: de to ytterste stedene den hviler på noe som står fast
    const o = fjernest(st.filter(l => l.mot === 0)) || fjernest(st); if (!o) return null; if (o.a.mot && !o.b.mot) [o.a, o.b] = [o.b, o.a]; return { ...o, F, innspent: false };
  }
  // Beina som står på det samme som a eller b, glir ikke. Et bein som så vidt slipper taket et øyeblikk, huskes litt.
  // To hjørner av samme fot er ikke to bein: er det stoff mellom dem, regnes foten som et ledd.
  _fotter(t, a, b, L) {
    const M = t._ft ||= [], ny = [], r = Math.max(3 * t.fem.h, .04 * L); for (const l of t.laster) if (l.mot !== null && (l.mot === a.mot || l.mot === b.mot)) { const m = M.find(q => q.mot === l.mot && Math.hypot(q.x - l.x, q.y - l.y) < r); if (m) m.tid = this.tid; else M.push({ x: l.x, y: l.y, mot: l.mot, inni: l.inni, tid: this.tid }); }
    t._ft = M.filter(q => this.tid - q.tid < .3); const o = .008 * t.bbox / L, ux = (b.x - a.x) * o, uy = (b.y - a.y) * o, samme = (p, q, s) => G.inside(t.flate, (p.x + q.x) / 2 + s * ux, (p.y + q.y) / 2 + s * uy);
    for (const q of t._ft) if ((q.inni || q.mot === a.mot && !samme(a, q, 1) || q.mot === b.mot && q.mot !== a.mot && !samme(b, q, -1)) && Math.hypot(q.x - a.x, q.y - a.y) > r && Math.hypot(q.x - b.x, q.y - b.y) > r && ny.length < 6) { q.fast = !a.mot && !q.mot; ny.push(q); } return ny;
  }
  _naer(t) { if (!t.laster?.length) return null; const f = t.fem, o = t._nm && t._nm.length === f.n ? t._nm : (t._nm = new Uint8Array(f.n)); o.fill(0); const P = t._np?.length === f.n ? t._np : (t._np = new Float32Array(f.n)); P.fill(0); for (const l of t.laster) { const w = Math.max(l.w, f.h * .55) * (l.inni ? 1.1 : 2.2), w2 = w * w, p = Math.hypot(l.fx, l.fy) / (2 * Math.max(l.w, f.h * .3) * t.t); for (let i = 0; i < f.n; i++) if ((f.x[i] - l.x) ** 2 + (f.y[i] - l.y) ** 2 < w2) { o[i] |= l.inni ? 1 : 2; if (p > P[i]) P[i] = p; } } return o; } // _np: trykket fra lasten som ligger der
  // Ting som bøyer seg skal fortsatt se ut til å berøre hverandre: flytt hver ting bittelitt til kontaktpunktene møtes.
  _pass() {
    const kon = this._last || []; if (!kon.length) return; const D = this.ting.filter(t => t.dyn), B = new Map(D.map(t => [t, []])), nod = (t, x, y) => { if (!t?.fem) return [0, 0]; const p = this._lok(t, [x, y]), f = t.fem; let b = 0, bd = Infinity; for (let i = 0; i < f.n; i++) { const d = (f.x[i] - p[0]) ** 2 + (f.y[i] - p[1]) ** 2; if (d < bd) { bd = d; b = i; } } const c = Math.cos(t.a), s = Math.sin(t.a), ux = t.u[2 * b] * t.ganger, uy = t.u[2 * b + 1] * t.ganger; return [c * ux - s * uy, s * ux + c * uy]; };
    for (const t of D) t.vis ||= { x: 0, y: 0, a: 0 };
    for (const e of kon) { const F = e.slag === 'k' || e.slag === 'tau' ? e.fn : Math.hypot(e.fx, e.fy); if (!(F > 0) || e.slag === 'tau') continue; const ua = nod(e.a, e.x, e.y), ub = nod(e.b, e.x, e.y), r = { e, dx: ub[0] - ua[0], dy: ub[1] - ua[1], F }; if (B.has(e.a)) B.get(e.a).push([r, -1]); if (B.has(e.b)) B.get(e.b).push([r, 1]); }
    const v0 = { x: 0, y: 0, a: 0 }, vi = t => (t?.vis && t.dyn ? t.vis : v0), L = this.bredde * .1;
    for (let it = 0; it < 6; it++) for (const [t, l] of B) {
      if (!l.length) { t.vis.x *= .8; t.vis.y *= .8; t.vis.a *= .8; continue; } let a00 = 1e-4, a01 = 0, a02 = 0, a11 = 1e-4, a12 = 0, a22 = 1e-3, b0 = 0, b1 = 0, b2 = 0, Fm = 0; for (const [r] of l) Fm = Math.max(Fm, r.F);
      for (const [r, sg] of l) { const { e } = r, o = sg > 0 ? e.a : e.b, vo = vi(o), rx = (e.x - t.x) / L, ry = (e.y - t.y) / L, ox = o?.dyn ? e.x - o.x : 0, oy = o?.dyn ? e.y - o.y : 0, gx = sg * r.dx - vo.x + vo.a * oy, gy = sg * r.dy - vo.y - vo.a * ox, w = Math.min(1, 4 * r.F / Fm); const rad = (nx, ny) => { const j2 = -ry * nx + rx * ny, g = -(gx * nx + gy * ny); a00 += w * nx * nx; a01 += w * nx * ny; a11 += w * ny * ny; a02 += w * nx * j2; a12 += w * ny * j2; a22 += w * j2 * j2; b0 += w * nx * g; b1 += w * ny * g; b2 += w * j2 * g; }; if (e.slag === 'k') rad(e.nx, e.ny); else { rad(1, 0); rad(0, 1); } }
      const d = a00 * (a11 * a22 - a12 * a12) - a01 * (a01 * a22 - a12 * a02) + a02 * (a01 * a12 - a11 * a02); if (Math.abs(d) < 1e-14) continue; const x = (b0 * (a11 * a22 - a12 * a12) - a01 * (b1 * a22 - a12 * b2) + a02 * (b1 * a12 - a11 * b2)) / d, y = (a00 * (b1 * a22 - a12 * b2) - b0 * (a01 * a22 - a12 * a02) + a02 * (a01 * b2 - b1 * a02)) / d, q = (a00 * (a11 * b2 - b1 * a12) - a01 * (a01 * b2 - b1 * a02) + b0 * (a01 * a12 - a11 * a02)) / d; t.vis.x += (x - t.vis.x) * .7; t.vis.y += (y - t.vis.y) * .7; t.vis.a += (q / L - t.vis.a) * .7; if (t.type === 'presse') { const d = t.retning, v = t.vis.x * d[0] + t.vis.y * d[1]; t.vis.x = d[0] * v; t.vis.y = d[1] * v; t.vis.a = 0; } // pressa går bare rett fram
    }
  }

  // ---------- brudd ----------
  _brudd() {
    if (this.uknuselig) return; for (const t of this.ting.filter(t => t.fem)) { if (!(t.alder > .1) || t.areal < (this.bredde * .02) ** 2 || t.uknuselig) continue; if (t.mat.duktil) { if (t._over > .12) { t._over = 0; knekk(this, t); } else if (t.pl?.ryker) this.brist(t, t.pl.punkt); continue; } t.over = t.maks > 1 ? t.over + 1 : 0; if (t.over >= 3 || (t.over && t.maks > 1.7) || t._over > .12) this.brist(t); }
  }
  // Hadde den røket av bøyningen alene? Da er det ikke knekkingen som er grunnen
  _utenKnekk(t) { const f = t.fem, r = f.solve(t.laster || []), it = 1 / t.t, nær = this._naer(t); for (let i = 0; i < f.n; i++) if (!(nær && nær[i]) && utnyttelse(t.mat, r.s[3 * i] * it, r.s[3 * i + 1] * it, r.s[3 * i + 2] * it) > .95) return true; return false; }
  // Ett stag som knekker ut, ryker der det er bøyd mest, og ikke i knutepunktet ved siden av
  _midtpaa(t, kl) { const f = t.fem, r = .28 * Math.hypot(kl.b.x - kl.a.x, kl.b.y - kl.a.y), c = [f.x[kl.topp], f.y[kl.topp]]; let b = kl.topp, bv = 0; for (let i = 0; i < f.n; i++) if (Math.hypot(f.x[i] - c[0], f.y[i] - c[1]) < r && Math.hypot(t._kx[2 * i], t._kx[2 * i + 1]) > .5) { const v = utnyttelse(t.mat, t._s[3 * i], t._s[3 * i + 1], t._s[3 * i + 2]); if (v > bv) { bv = v; b = i; } } return b; }
  brist(t, punkt) {
    const f = t.fem, m = t.mat, kl = t.knekk > .8 && !this._utenKnekk(t) ? t._kl : null, i = kl?.lokal ? (t.maksPunkt = this._midtpaa(t, kl)) : punkt ?? t.maksPunkt, p0 = [f.x[i], f.y[i]], s0 = [t._s[3 * i], t._s[3 * i + 1], t._s[3 * i + 2]], [s1, s2] = principal(...s0), over = t.maks, vri0 = kl && !kl.svai ? Math.atan2(kl.b.x - kl.a.x, kl.a.y - kl.b.y) - principal(...s0)[2] - Math.PI / 2 : 0 /* knekker den ut, ryker den tvers over */, stier = [this._sprekk(t, p0, vri0)], ekstra = kl ? 0 : Math.min(5, Math.floor((over - 1) * 1.6 * m.sprutt)); for (let k = 0; k < ekstra; k++) stier.push(this._sprekk(t, p0, (k % 2 ? -1 : 1) * (.5 + .45 * (k >> 1) + (this.tilf || Math.random)() * .3)));
    const b = this.bredde * .0011, snitt = st => { const l = [], r = []; for (let k = 0; k < st.length; k++) { const a = st[Math.max(0, k - 1)], c = st[Math.min(st.length - 1, k + 1)], d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / d * b / 2, ny = (c[0] - a[0]) / d * b / 2; l.push([st[k][0] + nx, st[k][1] + ny]); r.push([st[k][0] - nx, st[k][1] - ny]); } return [[...l, ...r.reverse()]]; };
    let biter = G.difference(t.flate, stier.map(snitt), this.tol * .4); if (biter.length < 2 && !(biter[0]?.length < t.flate.length)) /* ryker ett stag i en ramme, står resten igjen med et åpent gap */ { const th = principal(...s0)[2] + Math.PI / 2, L = t.bbox * 1.2, st = [[p0[0] - L * Math.cos(th), p0[1] - L * Math.sin(th)], p0, [p0[0] + L * Math.cos(th), p0[1] + L * Math.sin(th)]]; stier[0] = st.map(p => p); biter = G.difference(t.flate, [snitt(st)], this.tol * .4); }
    const o = this._beskriv(t, i, stier, kl), { mot } = o, P = [o.x, o.y], nye = this._erstatt(t, biter); for (const p of this.ting) if (p.type === 'presse' && p.tilstand === 'last') { p.brakk = p.F; p.tilstand = 'ferdig'; }
    // Litt av den lagrede energien blir til fart: bitene hopper så vidt fra hverandre
    for (const n of nye) { const dx = n.x - P[0], dy = n.y - P[1], d = Math.hypot(dx, dy) || 1, v = .12 * this.S * this.bredde * Math.min(1, m.sprutt + .15) * Math.min(1.5, over); n.pb.applyLinearImpulse(V(dx / d * v * n.kg * .5, dy / d * v * n.kg * .5), n.pb.getWorldCenter(), true); n.pb.applyAngularImpulse(((this.tilf || Math.random)() - .5) * v * n.kg * .06 * n.bbox * this.S, true); }
    // Knekker den ut, svinger bitene videre ut til siden, som et ledd som gir etter
    if (kl?.svai && t._kx) { // alt glir til siden og legger seg
      const e = [t._kx[2 * kl.topp], t._kx[2 * kl.topp + 1]], c = Math.cos(t.a), q = Math.sin(t.a), l = Math.hypot(...e) || 1, v = .55 * Math.sqrt((this.g || 1) * t.bbox) * this.S, d = V((c * e[0] - q * e[1]) / l * v, 0), y0 = Math.min(...this.verdensflate(t)[0].map(p => p[1])); for (const n of nye) { n.pb.setLinearVelocity(V(d.x * Math.min(1, (n.y - y0) / t.bbox * 1.4), 0)); n.pb.setAngularVelocity(-d.x / this.S / t.bbox * .8); } for (const [o] of mot) if (o.type === 'lodd' || o.type === 'kule') { o.mykt = false; o.pb.setLinearVelocity(d); } }
    if (kl && t._kx && !kl.lokal && !kl.svai) { const mid = f._naermest({ x: p0[0], y: p0[1] }), e = [t._kx[2 * mid], t._kx[2 * mid + 1]], c = Math.cos(t.a), q = Math.sin(t.a), ux = c * e[0] - q * e[1], uy = q * e[0] + c * e[1], v = .9 * Math.sqrt((this.g || 1) * t.bbox) * this.S, E = [kl.a, kl.b].map(l => this._ver(t, [l.x, l.y]));
      // Den er alt bøyd ut når den ryker. Bitene står derfor som en knekt linjal, og lasten folder dem sammen
      // Bøyen må være større enn bredden. Ellers går kraftlinja fortsatt gjennom begge bitene, og de blir stående
      const lx = E[1][0] - E[0][0], ly = E[1][1] - E[0][1], ll = Math.hypot(lx, ly) || 1, tv = this.verdensflate(t)[0].map(q => (q[1] * lx - q[0] * ly) / ll), ut = Math.min(.2 * t.bbox, Math.max(.04 * t.bbox, 1.15 * (Math.max(...tv) - Math.min(...tv))));
      if (nye.length > 1) for (const n of nye) { const o = Math.hypot(n.x - E[0][0], n.y - E[0][1]) < Math.hypot(n.x - E[1][0], n.y - E[1][1]) ? E[0] : E[1], ax = P[0] - o[0], ay = P[1] - o[1], d2 = ax * ax + ay * ay; if (d2 < (.1 * t.bbox) ** 2) continue; const fi = Math.atan((ax * uy - ay * ux) / Math.hypot(ux, uy) * ut / d2), cf = Math.cos(fi), sf = Math.sin(fi), dx = n.x - o[0], dy = n.y - o[1]; n.x = o[0] + cf * dx - sf * dy; n.y = o[1] + sf * dx + cf * dy; n.a += fi; n.pb.setTransform(V(n.x * this.S, n.y * this.S), n.a); }
      for (const n of nye) { const rx = P[0] - n.x, ry = P[1] - n.y, d2 = rx * rx + ry * ry || 1; n.pb.setLinearVelocity(V(ux * v / 2, uy * v / 2)); n.pb.setAngularVelocity((rx * uy - ry * ux) * v / 2 / d2 / this.S); } }
    const ev = { type: 'brudd', ...o, biter: nye, smuler: t.smuler || [] }; this.hendelser.push(ev); this.siste = ev; return ev;
  }
  // Hva som skjer i punkt i: spenningen, snittet, lastene og hva den står på. Brukes både når noe ryker og når stål gir etter
  _beskriv(t, i, stier, kl) {
    const f = t.fem, m = t.mat, p0 = [f.x[i], f.y[i]], s0 = [t._s[3 * i], t._s[3 * i + 1], t._s[3 * i + 2]], [s1, s2] = principal(...s0), st = stier[0], sn = f.section(t._s, t.t, ...st[0], ...st[st.length - 1]), P = this._ver(t, p0), slag = kl ? 'knekking' : m.fy ? 'flyt' : s1 / m.ft > -s2 / m.fc ? 'strekk' : 'trykk', sigma = slag === 'flyt' ? Math.max(m.fy, vonMises(...s0)) : slag === 'trykk' ? s2 : s1, grense = slag === 'flyt' ? m.fy : slag === 'trykk' ? -m.fc : m.ft;
    const stotte = [], mot = []; for (const e of this._last || []) for (const [a, b, x, y] of [[e.a, e.b, e.x, e.y], [e.b, e.a, e.x2 ?? e.x, e.y2 ?? e.y]]) if (a === t && (!b || b.type === 'fast') && (e.slag !== 'k' || e.fn > 0)) stotte.push(this._lok(t, [x, y])); else if (a === t && b?.dyn && e.slag !== 'tau') mot.push([b, this._lok(t, [x, y])]); // punktene som hviler på noe som står fast
    const verden = stier.map(q => q.map(p => this._ver(t, p))); return { x: P[0], y: P[1], mat: m, sti: verden[0], stier: verden, del: t, kraft: Math.max(t.kraft || 0, sum(t.laster) / 2), laster: (t.laster || []).map(l => ({ ...l })), stotte, mot, ...(this.tid - (t._truffet ?? -9) < .12 && { stot: true }), ...(this.skjelv && { skjelv: true }), grunn: { slag, sigma, grense, tvers: slag === 'trykk' ? s1 : s2, x: P[0], y: P[1], N: sn?.N ?? 0, V: sn?.V ?? 0, M: sn?.M ?? 0, ...(kl?.lokal && { lokal: true }), ...(kl?.svai && { svai: true }), knekk: t.knekk || 0, hakk: !!t.hakket && t.hakket >= t.maks * .999 } };
  }
  // Følg veien på tvers av det største strekket, begge veier fra der det starter, til den når ut av formen.
  _sprekk(t, p0, vri = 0) {
    const f = t.fem, m = t.mat, ds = Math.min(f.h * .33, t.bbox * .02), halv = sg => {
      const v = f.sample(t._s, 3, ...p0) || [1, 0, 0], a0 = principal(...v)[2] + Math.PI / 2 + vri; let dx = sg * Math.cos(a0), dy = sg * Math.sin(a0), x = p0[0], y = p0[1], sidelengs = 0; const ut = [];
      for (let k = 0; k < 500; k++) {
        const q = f.sample(t._s, 3, x + dx * ds * .5, y + dy * ds * .5); if (q) { const [s1, , th] = principal(...q); let ex = -Math.sin(th), ey = Math.cos(th); if (ex * dx + ey * dy < 0) { ex = -ex; ey = -ey; } const vekt = Math.max(0, Math.min(1, s1 / m.ft)) * .3; dx += (ex - dx) * vekt; dy += (ey - dy) * vekt; }
        sidelengs = sidelengs * .6 + ((this.tilf || Math.random)() - .5) * m.ujevn * 1.6; const c = Math.cos(sidelengs * .5), s = Math.sin(sidelengs * .5), l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const gx = c * dx - s * dy, gy = s * dx + c * dy; x += gx * ds; y += gy * ds; ut.push([x, y]); if (k > 1 && f.find(x, y) < 0) { ut.push([x + gx * ds, y + gy * ds]); break; }
      } return ut;
    }; const a = halv(1), b = halv(-1); return [...b.reverse(), p0, ...a];
  }

  // ---------- måle ----------
  probe(x, y) { const d = this.pick(x, y, 'del'); if (!d) return null; const p = this._lok(d, [x, y]), s = d.fem.sample(d._s, 3, ...p); if (!s) return null; const [s1, s2, a] = principal(...s); return { del: d, s1, s2, vinkel: a + d.a, vm: vonMises(...s), bruk: utnyttelse(d.mat, ...s), sxx: s[0], syy: s[1], sxy: s[2] }; }
  section(ax, ay, bx, by) { const L = Math.hypot(bx - ax, by - ay); if (!(L > 0)) return null; let d = null; for (let i = 1; i < 60 && !d; i++) d = this.pick(ax + (bx - ax) * i / 60, ay + (by - ay) * i / 60, 'del'); if (!d) return null; const a = this._lok(d, [ax, ay]), b = this._lok(d, [bx, by]), r = d.fem.section(d._s, d.t, ...a, ...b, 240); if (!r) return null; const p = q => [ax + (bx - ax) * q / L, ay + (by - ay) * q / L]; return { del: d, ...r, a: p(r.q0), b: p(r.q1) }; }
  drain() { const h = this.hendelser; this.hendelser = []; return h; }
  masse(mat) { return this.ting.reduce((s, t) => s + (t.avkapp ? 0 : (t.mag || t.loft) && !t.laast && !mat ? t.kg : t.type === 'del' && !t.laast && !t.mat.skjult && (!mat || t.mat.id === mat) ? t.kg : 0), 0); }

  // ---------- lagre ----------
  save() {
    const r = v => +v.toPrecision(7), R = f => f.map(q => q.map(p => [r(p[0]), r(p[1])])), T = [], L = [];
    for (const t of this.ting) { const o = { id: t.id, type: t.type, x: r(t.x), y: r(t.y), a: r(t.a) }; if (t.laast) o.laast = 1; if (t.merke) o.merke = t.merke; if (t.type === 'del') T.push({ ...o, lokal: 1, mat: t.mat.id, ...(t.t !== this.t && { t: t.t }), ...(t.uknuselig && { uknuselig: 1 }), ...(t.treg && { treg: r(t.treg) }), ...(t.tann && { tann: t.tann }), ...(t.ru && { ru: 1 }), ...(t.aare && { aare: t.aare.map(r) }), ...(t.former && { former: t.former.map(R) }), ...(t.pl && (q => q && { pl: q })(pakk(t))), ...(t.vri && { vri: t.vri.map(v => ({ ...v })) }), flate: R(t.flate) }); else if (t.type === 'fast') T.push({ ...o, lokal: 1, ...(t.mu !== undefined && { mu: t.mu }), flate: R(t.flate) }); else if (t.type === 'lodd' || t.type === 'kule') T.push({ ...o, lokal: 1, kg: t.kg, str: r(t.str), ...(t.sprett && { sprett: t.sprett }), ...(t.mag && { mag: 1 }), ...(t.loft && { loft: 1, farge: t.farge }) }); else if (t.type === 'presse') T.push({ id: t.id, type: 'presse', x: r(t.spiss[0]), y: r(t.spiss[1]), bredde: r(t.bredde), rate: t.rate, maks: t.maks, retning: t.retning, ...(o.laast && { laast: 1 }), ...(o.merke && { merke: o.merke }) }); else if (t.type === 'kasse') T.push({ id: t.id, type: 'bil', x: r(t.x), y: r(t.y - t.str * (.2 + .15 * .55)), kg: t.bilkg, fart: t.fart, str: r(t.str), ...(o.laast && { laast: 1 }), ...(o.merke && { merke: o.merke }) }); }
    for (const l of this.ledd) L.push(l.type === 'tau' ? { type: 'tau', ai: l.a?.id || 0, bi: l.b?.id || 0, la: l.la.map(r), lb: l.lb.map(r), lengde: r(l.lengde), ...(l.k && { k: r(l.k), ...(l.demp !== undefined && { demp: l.demp }) }), ...(l.laast && { laast: 1 }) } : { type: l.type, x: r(l.x), y: r(l.y), ai: l.a.id, bi: l.b?.id || 0, ...(l.fart && { fart: r(l.fart), maks: r(l.maks) }), ...(l.lite && { lite: 1 }), ...(l.laast && { laast: 1 }) });
    return { v: 1, bredde: this.bredde, g: this.g, t: this.t, mat: this.mat, ...(this.bolt !== 1 && { bolt: this.bolt }), ...(this.vist !== 1 && { vist: this.vist }), ...(this.fri && { fri: 1 }), ...(this.utenpaa && { utenpaa: 1 }), ...(this.uvekt && { uvekt: 1 }), ...(this.vind && { vind: { ...this.vind } }), ...(this.hav && { hav: { ...this.hav } }), ...(this.penner.length && { penner: this.penner.map(p => ({ ti: p.t.id, l: p.l.map(r) })) }), ...(this.skjelvplan && { skjelv: this.skjelvplan }), ting: T, ledd: L };
  }
  static load(j, lett) {
    const w = new World({ lett, bredde: j.bredde, g: j.g, t: j.t, mat: j.mat, bolt: j.bolt, vist: j.vist, fri: j.fri, utenpaa: j.utenpaa, uvekt: j.uvekt }); if (j.vind) w.vind = { stoff: j.vind.stoff, fart: j.vind.fart }; if (j.hav) w.hav = { ...j.hav }; if (j.skjelv) { w.skjelvplan = j.skjelv; w.skjelv = { ...j.skjelv, t: -(j.skjelv.om || 0) }; } for (const o of j.ting || []) { const t = w.add(o); if (t) { if (o.laast) t.laast = 1; if (o.merke) t.merke = o.merke; if (o.uknuselig) t.uknuselig = 1; if (o.vri) t.vri = o.vri.map(v => ({ ...v })); } }
    for (const o of j.ledd || []) { let q = o; const id = i => w.ting.find(t => t.id === i); if (o.ai !== undefined) { if (o.type === 'tau') { q = { type: 'tau', lengde: o.lengde, k: o.k, demp: o.demp, a: w._ver(id(o.ai), o.la), b: w._ver(id(o.bi), o.lb), A: id(o.ai) || null, B: id(o.bi) || null }; } else { const T = [id(o.ai), id(o.bi)].filter(Boolean); if (!T.length) continue; q = { ...o, id: undefined, ting: T }; } } const l = w.join(q); if (l && o.laast) l.laast = 1; } for (const p of j.penner || []) { const t = w.ting.find(t => t.id === p.ti); if (t) w.penner.push({ id: w._id++, t, l: [...p.l], sti: [] }); } return w;
  }
}

// planck: tangenten er (ny, −nx). Hos oss er den (−ny, nx), derfor minus foran tangentImpulse over.
export const erLodd = t => t.type === 'lodd' || (t.type === 'kule' && !t.mag && !t.loft); // noe tungt man har satt på
// Fysikkmotoren regner med enklere former, så treffpunktet kan havne litt utenfor. Da flyttes det inn på kanten
function paaKant(t, l) { if (G.inside(t.flate, l[0], l[1])) return l; let b = 1e9, q = l; for (const r of t.flate) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], dx = c[0] - a[0], dy = c[1] - a[1], u = Math.max(0, Math.min(1, ((l[0] - a[0]) * dx + (l[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), x = a[0] + u * dx, y = a[1] + u * dy, d = Math.hypot(x - l[0], y - l[1]); if (d < b) { b = d; q = [x, y]; } } return q; }
const RU = .95; // friksjonen på stein som er hogd ru i fugene
// Er formen en hel, rund skive? Da skal den rulle som en, ikke som en mangekant
const rundt = f => { if (f.length !== 1 || f[0].length < 20) return 0; let r = 0; for (const p of f[0]) r += Math.hypot(p[0], p[1]) / f[0].length; return f[0].every(p => Math.abs(Math.hypot(p[0], p[1]) / r - 1) < .006) ? r : 0; };
const fart = (t, x, y, n, S) => (t.dyn ? (t._fx - t._fo * (y - t.pb.getPosition().y)) * n.x + (t._fy + t._fo * (x - t.pb.getPosition().x)) * n.y : 0);
const sum = l => (l || []).reduce((a, q) => a + Math.hypot(q.fx, q.fy), 0);
const nodeU = (f, u, x, y) => { let b = 0, bd = Infinity; for (const i of f.edgeNodes) { const d = (f.x[i] - x) ** 2 + (f.y[i] - y) ** 2; if (d < bd) { bd = d; b = i; } } return [u[2 * b], u[2 * b + 1]]; };

// Omrisset av et klassisk lodd: bred fot, skuldre, hals og knott. r er halve høyden.
export function loddform(r) { const p = [[-.86, -1], [.86, -1], [.92, -.93], [.92, .2], [.84, .38], [.42, .5], [.3, .6], [.34, .72], [.36, .85], [.26, .97], [.1, 1], [-.1, 1], [-.26, .97], [-.36, .85], [-.34, .72], [-.3, .6], [-.42, .5], [-.84, .38], [-.92, .2], [-.92, -.93]]; return p.map(q => [q[0] * r, q[1] * r]); }
