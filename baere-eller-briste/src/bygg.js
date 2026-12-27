// Endringene du gjør med hendene: legge til, smelte sammen, kutte, flytte, fjerne og angre.
// Byggverket finnes i to utgaver når det går: verdenen som lever (w), og slik det var før du slapp (bygg, ren JSON).
// Ting som ikke har røket, har samme id og samme egne koordinater i begge. Derfor kan et kutt i den ene føres rett inn i den andre.
import { World } from './world.js';
import * as G from './geom.js';

const kopi = o => (globalThis.structuredClone ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
const rot = (a, x, y) => { const c = Math.cos(a), s = Math.sin(a); return [c * x - s * y, s * x + c * y]; };
const boks = f => G.bounds(f), naer = (a, b, m) => a[0] <= b[2] + m && b[0] <= a[2] + m && a[1] <= b[3] + m && b[1] <= a[3] + m;

// Ser formen ut som et hjul, og er p omtrent i midten? Da er det akselen man mener
const hjul = (f, p) => { const r = f[0], A = G.area([r]), P = r.reduce((s, q, i) => { const n = r[(i + 1) % r.length]; return s + Math.hypot(n[0] - q[0], n[1] - q[1]); }, 0), c = G.centroid([r]); return 4 * Math.PI * A / (P * P) > .93 && r.length > 10 && Math.hypot(c[0] - p[0], c[1] - p[1]) < .5 * Math.sqrt(A / Math.PI); };
// Nærmeste punkt på omrisset av flatene F, og hvor langt unna det er
function kant(F, p) { let q = null, d = Infinity; for (const f of F) for (const g of f) for (let i = 0; i < g.length; i++) { const a = g[i], c = g[(i + 1) % g.length], dx = c[0] - a[0], dy = c[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), e = [a[0] + u * dx, a[1] + u * dy], l = Math.hypot(e[0] - p[0], e[1] - p[1]); if (l < d) { d = l; q = e; } } return { q, d }; }
// En arm fra det nærmeste stykket av F og fram til p, så det er stoff i begge der bolten sitter
function ore(F, p, r, tol) {
  let q = null, d = Infinity, k = -1; F.forEach((f, j) => { for (const g of f) for (let i = 0; i < g.length; i++) { const a = g[i], c = g[(i + 1) % g.length], dx = c[0] - a[0], dy = c[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), e = [a[0] + u * dx, a[1] + u * dy], l = Math.hypot(e[0] - p[0], e[1] - p[1]); if (l < d) { d = l; q = e; k = j; } } }); if (!q || d > 1.6 * r) return null; const n = d || 1, inn = [q[0] + (q[0] - p[0]) / n * .5 * r, q[1] + (q[1] - p[1]) / n * .5 * r], arm = G.stroke([p, inn], .62 * r, tol)[0], u = G.union(F[k], [arm], tol); return u.length === 1 ? { F: F.map((f, j) => (j === k ? u[0] : f)), arm } : null;
}

export class Bygg {
  constructor(w) { this.w = w; this.bygg = null; this.sprekker = []; this.fortid = []; this.framtid = []; }
  get gaar() { return !!this.bygg; }

  // ---------- slippe og spole ----------
  slipp() { this.bygg = this.w.save(); this.opphav = new Map(); this.sprekker = []; }
  tilbake() { if (!this.bygg) return this.w; const P = this.w.penner; this.w = World.load(this.bygg); this.w.penner.forEach((p, i) => { if (P[i]?.sti.length > 1) p.gammel = P[i].sti; }); this.bygg = null; tauplass(this.w); return this.w; }

  // Det som står der nå, blir det du bygger videre på. Angre gir deg det du hadde før du slapp.
  frys() { if (!this.bygg) return false; const naa = this.w.save(); this.fortid.push({ w: kopi(this.bygg), bygg: null, sprekker: [] }); this.framtid = []; this.w = World.load(naa); this.bygg = null; this.sprekker = []; this.opphav = new Map(); tauplass(this.w); return true; }

  // ---------- angre ----------
  _naa(levende) { return levende && this.bygg ? { w: this.w.save(), bygg: kopi(this.bygg), sprekker: this.sprekker } : { w: this.bygg ? kopi(this.bygg) : this.w.save(), bygg: null, sprekker: this.sprekker }; }
  husk() { this.fortid.push(this._naa(true)); if (this.fortid.length > 80) this.fortid.shift(); this.framtid = []; }
  glem() { this.fortid.pop(); } // det ble ikke noe av endringen likevel
  _bruk(e) { this.w = World.load(e.w); this.bygg = e.bygg ? kopi(e.bygg) : null; this.sprekker = e.sprekker || []; this.opphav = new Map(); tauplass(this.w); }
  angre() { const e = this.fortid.pop(); if (!e) return false; this.framtid.push(this._naa(!!e.bygg)); this._bruk(e); return true; }
  gjorom() { const e = this.framtid.pop(); if (!e) return false; this.fortid.push(this._naa(!!e.bygg)); this._bruk(e); return true; }

  // ---------- legge til ----------
  // o = { mat, t, fast, egen, sone }. Gir tingene som ble laget eller endret.
  leggTil(flate, o = {}) {
    const { w } = this, tol = w.tol; let deler = [flate]; const ut = [];
    if (o.sone) deler = deler.flatMap(d => G.intersection(d, [G.rect((o.sone[0] + o.sone[2]) / 2, (o.sone[1] + o.sone[3]) / 2, o.sone[2] - o.sone[0], o.sone[3] - o.sone[1])], tol));
    // Der det alt står noe annet, blir det ikke mer stoff
    const like = t => t.type === 'del' && !t.laast && !o.fast && t.mat.id === o.mat && Math.abs(t.t - (o.t || w.t)) < 1e-9;
    const hindre = w.ting.filter(t => t.type === 'fast' || (t.type !== 'presse' && !o.egen && !like(t)) || (t.laast && t.mat?.skjult)), min = (w.bredde * .0035) ** 2;
    if (hindre.length) deler = deler.flatMap(d => { const b = boks(d), h = hindre.map(t => w.verdensflate(t)).filter(f => naer(b, boks(f), 0)); return h.length ? G.difference(d, h, tol) : [d]; });
    deler = deler.filter(d => G.area(d) > min);
    for (let d of deler) {
      if (o.fast) { const t = w.add({ type: 'fast', flate: d }); if (t) { ut.push(t); this._inn(t, { type: 'fast', flate: d }); } continue; }
      // Bare det streken selv er borti, limes. Et hjul som svinger om en bolt på noe annet streken treffer, får fortsette å rulle
      const roer = o.egen ? [] : w.ting.filter(like).filter(t => { const f = w.verdensflate(t); if (!naer(boks(d), boks(f), tol)) return false; const u = G.union(d, [f], tol); return u.length === 1 && G.area(u[0]) < G.area(d) + G.area(f) + min; }), svinger = t => roer.some(c => c !== t && c.areal > t.areal && w.ledd.filter(l => l.type === 'bolt' && ((l.a === t && l.b === c) || (l.a === c && l.b === t))).length === 1);
      const med = [], d0 = d; for (const t of roer.filter(t => !svinger(t))) { const f = w.verdensflate(t), u = G.union(d, [f], tol); if (u.length === 1 && G.area(u[0]) < G.area(d) + G.area(f) + min) { d = u[0]; med.push(t); } }
      if (!med.length) { const t = w.add({ type: 'del', flate: d, mat: o.mat, t: o.t, tann: o.tann }); if (t) { ut.push(t); this._innDel(t); } continue; }
      const [forst, ...andre] = med.sort((a, b) => w.ting.indexOf(a) - w.ting.indexOf(b)), ledd = w.ledd.filter(l => andre.includes(l.a) || andre.includes(l.b)).map(spes), F = [...med.flatMap(t => this._formene(t)), d0]; let nye = this._bytt(forst, [d]); if (nye.length === 1 && F.length < 60) this._minnFormer(nye[0], F);
      if (!nye.length) continue; for (const t of andre) { w.remove(t); this._ut(t.id); } for (const l of ledd) { const n = w.join(l); if (n) this._innLedd(n); } ut.push(...nye);
    }
    tauplass(w); return ut;
  }
  // Mange løse deler på én gang. De regnes bare mot det som sto der fra før, ikke mot hverandre
  stable(F, o = {}) {
    const { w } = this, tol = w.tol, min = (w.bredde * .0035) ** 2, ut = [], H = w.ting.filter(t => t.type !== 'presse' && t.flate).map(t => w.verdensflate(t)).map(f => [f, boks(f)]), fri = f => { const b = boks(f), h = H.filter(q => naer(b, q[1], -tol * 2)).map(q => q[0]); return h.length ? G.difference(f, h, tol) : [f]; };
    for (const f of o.fast || []) { const d = { type: 'fast', flate: f }, t = w.add(d); if (t) { ut.push(t); this._inn(t, d); } } for (const f of F) for (const d of fri(f)) if (G.area(d) > min) { const t = w.add({ type: 'del', flate: d, mat: o.mat, ...(o.ru && { ru: 1 }) }); if (t) { ut.push(t); this._innDel(t); } } if (o.bolter && ut.length === F.length) { for (const b of o.bolter) { const l = w.join({ type: 'bolt', x: b.x, y: b.y, ting: b.j < 0 ? [ut[b.i], ...w.ting.filter(t => t.type === 'fast' && w._b(t, b.x, b.y)).slice(0, 1)] : [ut[b.i], ut[b.j]] }); if (l) this._innLedd(l); } tauplass(w); } return ut;
  }
  // Et bånd: korte biter med hengsler. ender = { i, p, t } for det som skal sitte fast i noe
  baand(F, hengsler, ender, o = {}) {
    const { w } = this, tol = w.tol, min = (w.bredde * .0035) ** 2, uten = new Set(ender.map(e => e.t)), H = w.ting.filter(t => t.type !== 'presse' && t.flate && !uten.has(t)).map(t => w.verdensflate(t)).map(f => [f, boks(f)]), ut = F.map(f => { const b = boks(f), h = H.filter(q => naer(b, q[1], -tol * 2)).map(q => q[0]), d = h.length ? G.difference(f, h, tol) : [f]; if (d.length !== 1 || !(G.area(d[0]) > min)) return null; const t = w.add({ type: 'del', flate: d[0], mat: o.mat }); if (t) { if (o.mat === 'gummi') t.uknuselig = 1; /* bitene strekker seg ikke, så gummi ville røket for lett */ this._innDel(t); } return t; });
    const l = q => { const n = w.join(q); if (n) this._innLedd(n); }; for (const h of hengsler) if (ut[h.i] && ut[h.j]) l({ type: 'bolt', lite: 1, x: h.p[0], y: h.p[1], ting: [ut[h.i], ut[h.j]] }); for (const e of ender) if (ut[e.i]) l({ type: 'bolt', x: e.p[0], y: e.p[1], ting: [ut[e.i], e.t] }); tauplass(w); return ut.filter(Boolean);
  }
  // En ferdig ting av flere deler og ledd, med føttene i (x, y)
  sett(deler, ledd, x, y) {
    const { w } = this, ut = []; for (const d of deler) { const t = w.add({ type: 'del', flate: G.translate(d.flate, x, y), mat: d.mat }); if (t) { ut.push(t); this._innDel(t); } } for (const l of ledd) { const p = [l.x + x, l.y + y], T = ut.filter(t => w._b(t, ...p)).slice(-2); if (!T.length || (T.length < 2 && !l.fart && l.type !== 'feste' && ut.length > 1)) continue; if (T.length < 2) continue; const n = w.join({ type: l.type, x: p[0], y: p[1], ting: T.reverse(), ...(l.fart && { fart: l.fart }) }); if (n) this._innLedd(n); } tauplass(w); return ut;
  }
  // Kopier av noe, hver med sin plass { dx, dy, da } rundt p. Det som havner oppå noe annet, blir ikke med
  gjenta(ting, plasser, p, egen) {
    const { w } = this, T = [...ting], en = T.length === 1 && T[0].type === 'del' && !T[0].tann && !T[0].ru && !w.ledd.some(l => l.a === T[0] || l.b === T[0]) ? T[0] : null, ut = [];
    if (en) { const f = w.verdensflate(en), o = { mat: en.mat.id, t: en.t === w.t ? undefined : en.t, egen }; for (const q of plasser) ut.push(...this.leggTil(G.translate(G.rotate(f, q.da, p[0], p[1]), q.dx, q.dy), o)); return ut; }
    const H = w.ting.filter(t => t.type !== 'presse' && t.flate).map(t => w.verdensflate(t)).map(f => [f, boks(f)]), F = T.map(t => w.verdensflate(t)); for (const q of plasser) { const nye = F.map(f => G.translate(G.rotate(f, q.da, p[0], p[1]), q.dx, q.dy)); if (nye.some(f => { const b = boks(f); return H.some(h => naer(b, h[1], -w.tol * 4) && G.intersection(f, [h[0]], w.tol).reduce((s, d) => s + G.area(d), 0) > (w.bredde * .006) ** 2); })) continue; ut.push(...this.kopier(T, q.dx, q.dy, q.da, p)); H.push(...nye.map(f => [f, boks(f)])); } return ut;
  }
  // En ting som ikke er en del: lodd, kule, bil, presse
  penn(x, y) { const p = this.w.penn(x, y); if (p && this.bygg?.ting.some(t => t.id === p.t.id)) (this.bygg.penner ||= []).push({ ti: p.t.id, l: [...p.l] }); return p; }
  settInn(o) { const t = this.w.add(o); if (t) this._inn(t, o); return t; }
  ledd(o) {
    if (o.som && o.type !== 'tau' && !o.ting) { const q = this.somVed([o.x, o.y], o.som, o.type); if (q) { const F = q.b.former ? this._formene(q.b) : null, n = q.F ? this._bytt(q.b, q.F) : [q.b]; if (n.length) { if (F && q.arm) this._minnFormer(n[0], [...F, q.arm]); const b = n.find(t => this.w._b(t, ...q.p)) || n[0], T = [q.a, b], D = o.fart ? T.sort((a, b) => a.kg - b.kg) : T; const l = this.w.join({ ...o, som: undefined, x: q.p[0], y: q.p[1], ting: D }); if (l) { l.som = 1; this._innLedd(l); tauplass(this.w); return l; } } } }
    if (o.type === 'bolt' && !o.ting) { const c = this._navet([o.x, o.y]); if (c) o = { ...o, x: c[0], y: c[1] }; const T = this.w.ting.filter(t => (t.dyn || t.type === 'fast') && t.type !== 'kasse' && t.type !== 'hjul' && this.w._b(t, o.x, o.y)), s = T.length === 1 && !T[0].laast && T[0].type === 'del' ? this.skill(T[0], [o.x, o.y], o.som) || this._navtil(T[0], [o.x, o.y]) : null; if (s) o = { ...o, ting: s, ...(s.p && { x: s.p[0], y: s.p[1], somt: 1 }) }; else if (o.fart && T.length > 1) { const D = T.filter(t => t.dyn).slice(-2).sort((a, b) => a.kg - b.kg), F = T.find(t => !t.dyn); o = { ...o, ting: D.length > 1 ? D : [D[0], F].filter(Boolean) }; } } /* motoren vrir den minste, samme vei uansett hva som ble tegnet først */ const l = this.w.join(o); if (l) { if (o.somt) l.som = 1; this._innLedd(l); tauplass(this.w); } return l; }

  // ---------- kutte ----------
  // Skreller like mye av hele byggverket til det veier det det får lov til. Gir hvor mye tynnere hver strek ble, eller null
  tynnUt(maks) {
    const { w } = this, D = w.ting.filter(t => t.type === 'del' && !t.laast && !t.tann && !t.mat?.treg && !t.uknuselig); if (!D.length) return null; const F0 = D.map(t => w.verdensflate(t)), v = D.map(t => (t.t || w.t) * t.mat.rho), fast = w.masse() - D.reduce((s, t) => s + t.kg, 0), kg = F => F.reduce((s, q, i) => s + q.reduce((a, f) => a + G.area(f), 0) * v[i], fast), krymp = (f, d) => G.difference(f, f.flatMap(r => r.map((p, i) => [p, r[(i + 1) % r.length]]).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-9).map(([a, b]) => G.bit(a, b, 2 * d))), w.tol * .25).filter(q => G.area(q) > 1e-9);
    let F = F0.map(f => [f]), d = 0; for (let n = 0; n < 7 && kg(F) > maks; n++) { const om = F.reduce((s, q, i) => s + q.reduce((a, f) => a + G.perimeter(f), 0) * v[i], 0); d += Math.max((kg(F) - maks) / om * 1.01, w.bredde * 2e-6); F = F0.map(f => krymp(f, d)); if (F.some(q => q.length !== 1)) return null; /* da ville noe falt fra hverandre */ } if (kg(F) > maks || !d) return null; D.forEach((t, i) => this._bytt(t, F[i])); return 2 * d;
  }
  smell(t) { if (this.gaar) this.w.hendelser.push({ type: 'smell', x: t.x, y: t.y, r: t.str, farge: t.farge }); this.fjern(t); }
  // linjer: veien kniven gikk. Tau og fjærer den krysset, ryker også
  kutt(kuttere, linjer = []) {
    const { w } = this, B = kuttere.map(boks); let n = 0, stk = 0; for (const l of [...w.ledd]) if (l.type === 'tau' && !l.laast) { const T = tauvei(w, l); if (linjer.some(L => L.some((p, i) => i && T.some((q, j) => j && krysser(L[i - 1], p, T[j - 1], q))))) { this.fjern(l); n++; } }
    for (const t of w.ting.filter(t => t.loft)) if (linjer.some(L => L.some((p, i) => i && G.segDist(t.x, t.y, ...L[i - 1], ...p) < t.str))) { this.smell(t); n++; }
    for (const t of [...w.ting]) {
      if ((t.type !== 'del' && t.type !== 'fast') || t.laast || t.mat?.treg /* sprellemannen er malt tre, og saga biter ikke på ham */) continue; const f = w.verdensflate(t), b = boks(f), k = kuttere.filter((_, i) => naer(b, B[i], 0)); if (!k.length) continue;
      const for_ = G.area(f), nye = G.difference(f, k, w.tol), etter = nye.reduce((s, q) => s + G.area(q), 0); if (for_ - etter < w.tol * w.tol * 4) continue; n++;
      if (t.type === 'del') stk += this._bytt(t, nye).length; else { w.remove(t); this._ut(t.id); for (const q of nye) if (G.area(q) > (w.bredde * .0035) ** 2) { const a = w.add({ type: 'fast', flate: q }); if (a) this._inn(a, { type: 'fast', flate: q }); } }
    }
    if (n) tauplass(w); return { truffet: n, biter: stk };
  }
  // Bytter formen til en ting som blir værende der den er
  form(t, flater) { const { w } = this; let n; if (t.type === 'fast') { w.remove(t); this._ut(t.id); n = flater.map(q => { const a = w.add({ type: 'fast', flate: q }); if (a) this._inn(a, { type: 'fast', flate: q }); return a; }).filter(Boolean); } else n = this._bytt(t, flater); tauplass(w); return n; }
  // Når noe smelter sammen, husker delen hva den ble tegnet av. Så kan en bolt skille dem igjen, og et hjul blir et hjul
  _formene(t) { return t.former ? t.former.map(f => f.map(q => q.map(p => this.w._ver(t, p)))) : [this.w.verdensflate(t)]; }
  _minnFormer(t, F) { t.former = F.map(f => f.map(q => q.map(p => this.w._lok(t, p)))); const o = this.bygg?.ting.find(o => o.id === t.id); if (o) o.former = kopi(t.former); }
  // Er punktet inni to av formene delen ble tegnet av? Da får du de to gruppene { a, b } med flater, ellers null
  skille(t, p, som = 0) {
    if (!t?.former || t.former.length < 2 || t.tann || t.pl) return null; const { w } = this, tol = w.tol, min = (w.bredde * .004) ** 2, R = this._formene(t), inni = R.filter(f => G.inside(f, ...p)), hj = inni.length === 1 && hjul(inni[0], p), ved = inni.length && !hj && som ? R.filter(f => !inni.includes(f)).map(f => ({ f, d: kant([f], p).d })).filter(o => o.d < som).sort((a, b) => a.d - b.d)[0]?.f : null; if (!inni.length || (inni.length < 2 && !hj && !ved)) return null; const naa = [w.verdensflate(t)], F = R.map(f => { const d = G.intersection(f, naa, tol).filter(q => G.area(q) > min); return d.length ? { f, d, A: d.reduce((s, q) => s + G.area(q), 0), b: d.map(boks), i: d.some(q => G.inside(q, ...p)) } : null; }).filter(Boolean);
    const K = F.filter(f => f.i).sort((a, b) => a.A - b.A); if (!K.length) return null; const deler = (a, b) => a.d.reduce((s, q) => s + (b.d.some((r, j) => naer(boks(q), b.b[j], 0)) ? G.intersection(q, b.d, tol).reduce((s, x) => s + G.area(x), 0) : 0), 0);
    if (ved) { const q = this._somgrupper(F, K, ved, p, tol, min, deler); if (q || inni.length < 2) return q; }
    const nav = K.length < 2; if (nav && !F.some(f => f !== K[0] && deler(K[0], f) > min)) return null; const a = nav ? K[0] : K.find(f => K.some(g => g !== f && deler(f, g) < .72 * f.A && deler(g, f) < .97 * g.A)); if (!a) return null; /* ligger den ene helt inni den andre, er det bare en strek som ble tykkere */
    const rest = new Set(F.filter(f => f !== a)), B = new Set(nav ? [...rest].sort((f, g) => deler(a, g) - deler(a, f)).slice(0, 1) : K.filter(f => f !== a)), A = new Set([a]), voks = G_ => { for (let n = -1; n !== G_.size;) { n = G_.size; for (const f of rest) if (!G_.has(f) && [...G_].some(g => deler(f, g) > min * .2)) G_.add(f); } }; for (const f of B) rest.delete(f); voks(B); for (const f of B) rest.delete(f); voks(A); for (const f of rest) if (!A.has(f)) B.add(f);
    const samle = S => { const [f, ...r] = [...S].flatMap(q => q.d); return r.length ? G.union(f, r, tol).filter(q => G.area(q) > min) : [f]; }; let b = samle(B), arm = []; if (nav) { const o = ore(b, p, Math.sqrt(a.A / Math.PI), tol); if (!o) return null; b = o.F; arm = [o.arm]; } return { nav, a: samle(A), b, A: [...A].flatMap(q => q.d), B: [...[...B].flatMap(q => q.d), ...arm] };
  }
  // Bolten står like ved skjøten mellom to former som bare er limt kant i kant: de skilles der, og den andre får et øre inn til bolten
  _somgrupper(F, K, ved, p, tol, min, deler) {
    const V = F.find(f => f.f === ved); if (!V || !K.length || K.some(k => deler(k, V) > .35 * Math.min(k.A, V.A))) return null; const A = new Set(K), B = new Set([V]), rest = new Set(F.filter(f => !A.has(f) && f !== V)), inntil = (f, g) => deler(f, g) > min * .2 || (f.b.some(a => g.b.some(b => naer(a, b, tol))) && G.union(f.d[0], g.d, tol).length === 1);
    for (let n = -1; n !== rest.size;) { n = rest.size; for (const f of [...rest]) { const a = [...A].some(g => inntil(f, g)), b = !a && [...B].some(g => inntil(f, g)); if (a || b) { (a ? A : B).add(f); rest.delete(f); } } } for (const f of rest) B.add(f);
    const samle = S => { const [f, ...r] = [...S].flatMap(q => q.d); return r.length ? G.union(f, r, tol).filter(q => G.area(q) > min) : [f]; }, a = samle(A); let b = samle(B); if (a.length !== 1) return null; b = b.flatMap(f => G.difference(f, a, tol)).filter(q => G.area(q) > min); const { q, r } = this._somplass(a, b, p) || {}; if (!q) return null; const o = ore(b, q, r, tol); return o && { som: 1, p: q, a, b: o.F, A: [...A].flatMap(q => q.d), B: [...[...B].flatMap(q => q.d), o.arm] };
  }
  // Et sted inni a med stoff rundt, så nær b som det går an. r er størrelsen på øret som skal nå dit
  _somplass(a, b, p) { const R = this.w.boltR, { q, d } = kant(b, p); if (!q) return null; const inne = x => a.some(f => G.inside(f, ...x)); if (!inne(p)) return null; let n = d > R * .05 ? [(p[0] - q[0]) / d, (p[1] - q[1]) / d] : null; if (!n) { const e = kant(a, p); n = null; for (let v = 0; v < 6.28; v += .39) { const c = [Math.cos(v), Math.sin(v)], y = [q[0] + c[0] * R * 2, q[1] + c[1] * R * 2]; if (inne(y)) { const m = kant(a, y).d; if (!n || m > n[2]) n = [c[0], c[1], m]; } } if (!n) n = [(p[0] - e.q[0]) / (e.d || 1), (p[1] - e.q[1]) / (e.d || 1)]; } let best = null; for (let h = .3; h <= 4; h += .1) { /* også inn i noe som er tynnere enn bolten */ const y = [q[0] + n[0] * R * h, q[1] + n[1] * R * h]; if (!inne(y)) { if (best || R * h > d + R * .5) break; continue; } const m = Math.min(kant(a, y).d, R * 2); if (!best || m > best.m + R * .02) best = { q: y, m, h }; } return best && best.m > R * .3 ? { q: best.q, r: R * Math.max(3.4, best.h * .8) } : null; }
  // Trykker man et sted nær midten av et hjul, er det midten man mener. Ellers humper det
  _navet(p) { const { w } = this, T = w.ting.filter(t => t.type === 'del' && !t.laast && !t.tann && w._b(t, ...p)); for (const t of T) for (const f of this._formene(t)) if (G.inside(f, ...p) && hjul(f, p)) { const c = G.centroid([f[0]]); if (T.every(q => w._b(q, ...c))) return c; } return null; }
  // Det samme mellom to løse deler, også når de er av hvert sitt stoff. Gir { a, b, p, F }: a har stoff i p, og b får formen F
  somVed(p, som, slag = 'bolt') {
    const { w } = this, T = w.ting.filter(t => (t.dyn || t.type === 'fast') && t.type !== 'kasse' && t.type !== 'hjul' && t.type !== 'presse' && w._b(t, ...p)); if (T.length !== 1 || T[0].type !== 'del' || T[0].mat?.treg || T[0].merke === 'klokke') return null; const a = T[0], fa = w.verdensflate(a), kan = t => !t.laast && !t.tann && !t.pl; if (hjul(fa, p)) return null;
    const sammen = t => w.ledd.some(l => l.type !== 'tau' && ((l.a === a && l.b === t) || (l.b === a && l.a === t)) && slag === 'bolt' && Math.hypot(l.x - p[0], l.y - p[1]) < som); let best = null; for (const t of w.ting) { if (t === a || t.type !== 'del' || !t.dyn || t.mat?.treg || t.merke === 'klokke' || (!kan(t) && !kan(a)) || sammen(t)) continue; const f = w.verdensflate(t); if (!naer(boks(f), [p[0], p[1], p[0], p[1]], som)) continue; const k = kant([f], p); if (k.d < som && (!best || k.d < best.d)) best = { t, f, d: k.d }; } if (!best) return null;
    const i = a.former?.length > 1 && slag === 'bolt' ? this.skille(a, p, Math.min(som, best.d)) : null; if (i) return null; /* skjøten inni delen er nærmere */ const lag = (a, fa, b, fb, p) => { if (!kan(b)) return null; const s = this._somplass([fa], [fb], p), o = s && ore([fb], s.q, s.r, w.tol); return o && { a, b, p: s.q, F: o.F, arm: o.arm }; };
    const e = kant([best.f], p).q, d = best.d || 1, over = [e[0] + (e[0] - p[0]) / d * w.boltR * .4, e[1] + (e[1] - p[1]) / d * w.boltR * .4]; if (G.inside(fa, ...over) && G.inside(best.f, ...over)) return { a: best.t, b: a, p: over, F: null, arm: null }; /* de ligger alt oppå hverandre: bolten går dit */ return lag(a, fa, best.t, best.f, p) || lag(best.t, best.f, a, fa, over);
  }
  // Et hjul som er en egen del, og stikker utenfor det det skal sitte på: det andre får en arm fram til akselen
  _navtil(t, p) {
    const { w } = this, f = w.verdensflate(t); if (!hjul(f, p)) return null; let b = null, bd = 0; for (const o of w.ting) if (o !== t && o.type === 'del' && o.dyn && !o.laast && !o.tann) { const g = w.verdensflate(o); if (!naer(boks(f), boks(g), 0)) continue; const s = G.intersection(f, [g], w.tol).reduce((s, d) => s + G.area(d), 0); if (s > bd) { bd = s; b = o; } } if (!b || bd < .02 * t.areal) return null;
    const u = ore([w.verdensflate(b)], p, Math.sqrt(t.areal / Math.PI), w.tol), F = b.former ? this._formene(b) : null, n = u && this._bytt(b, u.F); if (n?.length === 1 && F) this._minnFormer(n[0], [...F, u.arm]); return n?.length ? [t, n.find(q => w._b(q, ...p)) || n[0]] : null;
  }
  // Skiller delen i to der bolten skal stå. Gir de to delene, den minste først
  skill(t, p, som) {
    const q = this.skille(t, p, som); if (q?.p) p = q.p; if (!q || !q.a.length || !q.b.length) return null; const { w } = this, o = { mat: t.mat.id, t: t.t === w.t ? undefined : t.t, ...(t.ru && { ru: 1 }) }, nye = this._bytt(t, q.b); if (!nye.length) return null; for (const n of nye) { delete n.former; const F = q.B.filter(f => G.intersection(f, [w.verdensflate(n)], w.tol).reduce((s, d) => s + G.area(d), 0) > .5 * G.area(f)); if (F.length > 1) this._minnFormer(n, F); }
    const andre = q.a.map(f => { const n = w.add({ type: 'del', flate: f, ...o }); if (n) { this._innDel(n); const F = q.A.filter(d => G.intersection(d, [f], w.tol).length); if (F.length > 1) this._minnFormer(n, F); } return n; }).filter(Boolean); if (!andre.length) return null; const par = [andre.find(n => w._b(n, ...p)) || andre[0], nye.find(n => w._b(n, ...p)) || nye[0]]; if (q.p) par.p = q.p; return par;
  }
  _bytt(t, flater) { const { w } = this, gml = t.former && flater.length ? this._formene(t) : null, l0 = w._ver(t, [0, 0]), g = { id: t.id, x: l0[0], y: l0[1], a: t.a }, nye = w.edit(t, flater).filter(Boolean); if (nye.length) { const stor = nye.reduce((a, b) => (b.areal > a.areal ? b : a)); for (const k of ['merke', 'navn', 'uknuselig']) if (t[k] && !stor[k]) stor[k] = t[k]; } this._arv(g, nye); this._byttI(g, nye); if (gml) for (const n of nye) if (n.type === 'del') { const b = boks(w.verdensflate(n)), F = gml.filter(q => naer(boks(q), b, 0)); /* bare boksene her, for saga kutter mange ganger i sekundet. skille() regner nøyaktig */ if (F.length > 1) this._minnFormer(n, F); } return nye; }

  // ---------- fjerne og flytte ----------
  fjern(x) { const { w } = this; if (x.mat?.treg) { for (const t of this.sammen(x)) if (t.mat?.treg) { w.remove(t); this._ut(t.id); } return; } /* hele mannen, ikke bare armen */ if (w.ledd.includes(x)) { const i = this._finnLedd(x); w.remove(x); if (i >= 0) this.bygg.ledd.splice(i, 1); return; } w.remove(x); this._ut(x.gruppe || x.id); }
  // Alt som henger fast i tingen med bolter og fester
  sammen(t) { const s = new Set([t]); for (let n = 0; n !== s.size;) { n = s.size; for (const l of this.w.ledd) if (l.type !== 'tau' && l.b && !l.laast) for (const [p, q] of [[l.a, l.b], [l.b, l.a]]) if (s.has(p) && !q.laast && q.type !== 'fast') s.add(q); } if (t.gruppe) for (const q of this.w.ting) if (q.gruppe === t.gruppe) s.add(q); return s; }
  flytt(ting, dx, dy, da = 0, p = [0, 0]) {
    const j = this.w.save(), ids = new Set([...ting].map(t => t.gruppe || t.id)), fl = (x, y) => { const q = rot(da, x - p[0], y - p[1]); return [p[0] + q[0] + dx, p[1] + q[1] + dy]; }, plass = new Map(j.ting.map(t => [t.id, t]));
    for (const o of j.ting) if (ids.has(o.id)) { [o.x, o.y] = fl(o.x, o.y); if (o.type === 'presse') o.retning = rot(da, ...o.retning); else if (o.type !== 'bil') o.a = (o.a || 0) + da; }
    const inni = (id, x, y) => { const o = plass.get(id); if (!o?.flate) return !!o; const q = rot(-(o.a || 0), x - o.x, y - o.y); return G.boltbar(o.flate, ...q, this.w.bredde * .045); };
    j.ledd = j.ledd.filter(l => {
      const A = ids.has(l.ai), Bb = ids.has(l.bi); if (!A && !Bb) return true;
      if (l.type === 'tau') { const e = (id, q) => { const o = plass.get(id); if (!o) return q; const r = rot(o.a || 0, ...q); return [o.x + r[0], o.y + r[1]]; }, a = e(l.ai, l.la), b = e(l.bi, l.lb); if (!l.k) l.lengde = Math.hypot(a[0] - b[0], a[1] - b[1]); /* tauet blir så langt det må, men fjæra spennes */ return l.lengde > 0; }
      if (A || !l.bi) { [l.x, l.y] = fl(l.x, l.y); } return inni(l.ai, l.x, l.y) && (!l.bi || inni(l.bi, l.x, l.y));
    });
    const b = this.bygg; this.w = World.load(j); this.bygg = b; tauplass(this.w); return [...ids].map(i => this.w.ting.find(t => t.id === i)).filter(Boolean);
  }
  kopier(ting, dx, dy, da = 0, p = [0, 0]) {
    const fl = (x, y) => { const q = rot(da, x - p[0], y - p[1]); return [p[0] + q[0] + dx, p[1] + q[1] + dy]; }, j = this.w.save(), ids = new Set([...ting].map(t => t.gruppe || t.id)), nye = new Map(), ut = []; for (const o of j.ting) if (ids.has(o.id)) { const { id, laast, merke: m0, ...r } = o; if (m0 === 'klokke' || /^mann/.test(m0 || '')) r.merke = m0; /* en kopi av ei klokke skal også ringe */ const [x, y] = fl(o.x, o.y), n = { ...r, x, y, ...(da && { a: (o.a || 0) + da }) }, t = this.w.add(n); if (t) { if (r.merke) t.merke = r.merke; nye.set(id, t); ut.push(t); this._innDel(t, n); } }
    for (const l of j.ledd) if (l.type !== 'tau' && nye.has(l.ai) && (!l.bi || nye.has(l.bi))) { const [x, y] = fl(l.x, l.y), n = this.w.join({ type: l.type, x, y, ting: [nye.get(l.ai), nye.get(l.bi)].filter(Boolean), lite: l.lite, fart: l.fart, maks: l.maks }); if (n) this._innLedd(n); } return ut;
  }

  // ---------- det som brister ----------
  brudd(h) {
    const { w } = this, o = this._rotTil(h.del.id), til = p => { const l = w._lok(h.del, p), q = rot(o.a, ...l); return [q[0] + o.x, q[1] + o.y]; }; if (this.bygg) this.sprekker.push({ id: o.id, stier: (h.stier || [h.sti]).map(s => s.map(til)) });
    this._arv({ id: h.del.id, x: h.del.x, y: h.del.y, a: h.del.a }, h.biter || []);
  }
  _rotTil(id) { return this.opphav?.get(id) || { id, x: 0, y: 0, a: 0 }; }
  _arv(g, nye) { if (!this.opphav) return; const o = this._rotTil(g.id); for (const n of nye) { const l = rot(-g.a, n.x - g.x, n.y - g.y), q = rot(o.a, ...l); this.opphav.set(n.id, { id: o.id === g.id ? g.id : o.id, x: o.x + q[0], y: o.y + q[1], a: o.a }); } }

  // ---------- føre endringer inn i det lagrede byggverket ----------
  _inn(t, o) { if (this.bygg) this.bygg.ting.push({ ...kopi(o), id: t.id }); }
  _innDel(t, o) { if (this.bygg) this.bygg.ting.push(o ? { ...kopi(o), id: t.id } : { id: t.id, type: 'del', lokal: 1, ...(t.tann && { tann: t.tann }), ...(t.ru && { ru: 1 }), mat: t.mat.id, t: t.t, x: t.x, y: t.y, a: t.a, flate: kopi(t.flate) }); this.opphav?.set(t.id, { id: t.id, x: 0, y: 0, a: 0 }); }
  _ut(id) { const b = this.bygg; if (!b) return; if (b.penner) b.penner = b.penner.filter(p => p.ti !== id); b.ting = b.ting.filter(o => o.id !== id); b.ledd = b.ledd.filter(l => l.ai !== id && l.bi !== id); }
  _byttI(g, nye) {
    const b = this.bygg, i = b ? b.ting.findIndex(o => o.id === g.id && o.type === 'del') : -1; if (i < 0) return; const B = b.ting[i], c = nye.map(n => rot(-g.a, n.x - g.x, n.y - g.y));
    b.ting.splice(i, 1, ...nye.map((n, k) => { const p = rot(B.a || 0, ...c[k]); const { merke, pl, ...r } = B; void pl; return { ...r, ...(n.merke && { merke: n.merke }), id: n.id, lokal: 1, flate: kopi(n.flate), x: B.x + p[0], y: B.y + p[1] }; })); for (const n of nye) this.opphav?.set(n.id, { id: n.id, x: 0, y: 0, a: 0 });
    const hvem = l => nye.findIndex((n, k) => G.boltbar(n.flate, l[0] - c[k][0], l[1] - c[k][1], this.w.bredde * .045));
    b.ledd = b.ledd.filter(l => { for (const [s, lo] of [['ai', 'la'], ['bi', 'lb']]) if (l[s] === g.id) { const p = l.type === 'tau' ? l[lo] : rot(-(B.a || 0), l.x - B.x, l.y - B.y), k = hvem(p); if (k < 0) return false; l[s] = nye[k].id; if (l.type === 'tau') l[lo] = [p[0] - c[k][0], p[1] - c[k][1]]; } return true; });
  }
  _innLedd(l) {
    const b = this.bygg; if (!b) return; const O = t => t && b.ting.find(o => o.id === t.id), a = O(l.a), c = O(l.b); if ((l.a && !a) || (l.b && !c)) return;
    if (l.type === 'tau') { b.ledd.push({ type: 'tau', ai: l.a?.id || 0, bi: l.b?.id || 0, la: [...l.la], lb: [...l.lb], lengde: l.lengde, ...(l.k && { k: l.k }) }); return; }
    const x = a.x ?? l.a.x, y = a.y ?? l.a.y, p = a.flate && a.lokal ? rot(a.a || 0, ...l.la) : l.la; b.ledd.push({ type: l.type, x: a.lokal || !a.flate ? x + p[0] : l.x, y: a.lokal || !a.flate ? y + p[1] : l.y, ai: l.a.id, bi: l.b?.id || 0, ...(l.lite && { lite: 1 }), ...(l.fart && { fart: l.fart, maks: l.maks }) });
  }
  _finnLedd(l) { const b = this.bygg; if (!b) return -1; let best = -1, bd = Infinity; b.ledd.forEach((o, i) => { if (o.type !== l.type || o.ai !== (l.a?.id || 0) || o.bi !== (l.b?.id || 0)) return; const d = l.type === 'tau' ? Math.hypot(o.la[0] - l.la[0], o.la[1] - l.la[1]) : Math.hypot(o.x - l.x, o.y - l.y); if (d < bd) { bd = d; best = i; } }); return best; }
}

const spes = l => (l.type === 'tau' ? { type: 'tau', a: l.p || null, b: l.q || null, lengde: l.lengde, k: l.k } : { type: l.type, x: l.x, y: l.y, lite: l.lite, fart: l.fart, maks: l.maks });
// Tau får plass først når tiden går. Her får de det med en gang, så de synes mens du bygger.
const krysser = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 0; };
// Slik snora henger på bildet, også når den er slakk
function tauvei(w, l) { const p = w._ver(l.a, l.la), q = w._ver(l.b, l.lb), d = Math.hypot(q[0] - p[0], q[1] - p[1]), s = l.k ? 0 : Math.max(0, (l.lengde || d) - d), h = s > d * 1e-3 ? Math.sqrt(.375 * s * (d + s)) : 0; return Array.from({ length: h ? 13 : 2 }, (_, i, { length: n } = { length: h ? 13 : 2 }) => { const t = i / (n - 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * h * t * (1 - t)]; }); }
export function tauplass(w) { for (const l of w.ledd) if (l.type === 'tau') { l.p = w._ver(l.a, l.la); l.q = w._ver(l.b, l.lb); } }
export { kopi };
