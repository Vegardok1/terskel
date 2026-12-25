// Endringene du gjør med hendene: legge til, smelte sammen, kutte, flytte, fjerne og angre.
// Byggverket finnes i to utgaver når det går: verdenen som lever (w), og slik det var før du slapp (bygg, ren JSON).
// Ting som ikke har røket, har samme id og samme egne koordinater i begge. Derfor kan et kutt i den ene føres rett inn i den andre.
import { World } from './world.js';
import * as G from './geom.js';

const kopi = o => (globalThis.structuredClone ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
const rot = (a, x, y) => { const c = Math.cos(a), s = Math.sin(a); return [c * x - s * y, s * x + c * y]; };
const boks = f => G.bounds(f), naer = (a, b, m) => a[0] <= b[2] + m && b[0] <= a[2] + m && a[1] <= b[3] + m && b[1] <= a[3] + m;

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
    const hindre = w.ting.filter(t => t.type === 'fast' || (t.type !== 'presse' && !o.egen && !like(t))), min = (w.bredde * .0035) ** 2;
    if (hindre.length) deler = deler.flatMap(d => { const b = boks(d), h = hindre.map(t => w.verdensflate(t)).filter(f => naer(b, boks(f), 0)); return h.length ? G.difference(d, h, tol) : [d]; });
    deler = deler.filter(d => G.area(d) > min);
    for (let d of deler) {
      if (o.fast) { const t = w.add({ type: 'fast', flate: d }); if (t) { ut.push(t); this._inn(t, { type: 'fast', flate: d }); } continue; }
      const med = []; if (!o.egen) for (const t of w.ting.filter(like)) { const f = w.verdensflate(t); if (!naer(boks(d), boks(f), tol)) continue; const u = G.union(d, [f], tol); if (u.length === 1 && G.area(u[0]) < G.area(d) + G.area(f) + min) { d = u[0]; med.push(t); } }
      if (!med.length) { const t = w.add({ type: 'del', flate: d, mat: o.mat, t: o.t, tann: o.tann }); if (t) { ut.push(t); this._innDel(t); } continue; }
      const [forst, ...andre] = med.sort((a, b) => w.ting.indexOf(a) - w.ting.indexOf(b)), ledd = w.ledd.filter(l => andre.includes(l.a) || andre.includes(l.b)).map(spes); let nye = this._bytt(forst, [d]);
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
  ledd(o) { const l = this.w.join(o); if (l) { this._innLedd(l); tauplass(this.w); } return l; }

  // ---------- kutte ----------
  smell(t) { if (this.gaar) this.w.hendelser.push({ type: 'smell', x: t.x, y: t.y, r: t.str, farge: t.farge }); this.fjern(t); }
  // linjer: veien kniven gikk. Tau og fjærer den krysset, ryker også
  kutt(kuttere, linjer = []) {
    const { w } = this, B = kuttere.map(boks); let n = 0, stk = 0; for (const l of [...w.ledd]) if (l.type === 'tau' && !l.laast) { const T = tauvei(w, l); if (linjer.some(L => L.some((p, i) => i && T.some((q, j) => j && krysser(L[i - 1], p, T[j - 1], q))))) { this.fjern(l); n++; } }
    for (const t of w.ting.filter(t => t.loft)) if (linjer.some(L => L.some((p, i) => i && G.segDist(t.x, t.y, ...L[i - 1], ...p) < t.str))) { this.smell(t); n++; }
    for (const t of [...w.ting]) {
      if ((t.type !== 'del' && t.type !== 'fast') || t.laast) continue; const f = w.verdensflate(t), b = boks(f), k = kuttere.filter((_, i) => naer(b, B[i], 0)); if (!k.length) continue;
      const for_ = G.area(f), nye = G.difference(f, k, w.tol), etter = nye.reduce((s, q) => s + G.area(q), 0); if (for_ - etter < w.tol * w.tol * 4) continue; n++;
      if (t.type === 'del') stk += this._bytt(t, nye).length; else { w.remove(t); this._ut(t.id); for (const q of nye) if (G.area(q) > (w.bredde * .0035) ** 2) { const a = w.add({ type: 'fast', flate: q }); if (a) this._inn(a, { type: 'fast', flate: q }); } }
    }
    if (n) tauplass(w); return { truffet: n, biter: stk };
  }
  // Bytter formen til en ting som blir værende der den er
  form(t, flater) { const { w } = this; let n; if (t.type === 'fast') { w.remove(t); this._ut(t.id); n = flater.map(q => { const a = w.add({ type: 'fast', flate: q }); if (a) this._inn(a, { type: 'fast', flate: q }); return a; }).filter(Boolean); } else n = this._bytt(t, flater); tauplass(w); return n; }
  _bytt(t, flater) { const { w } = this, l0 = w._ver(t, [0, 0]), g = { id: t.id, x: l0[0], y: l0[1], a: t.a }, nye = w.edit(t, flater).filter(Boolean); if (nye.length) { const stor = nye.reduce((a, b) => (b.areal > a.areal ? b : a)); for (const k of ['merke', 'navn', 'uknuselig']) if (t[k] && !stor[k]) stor[k] = t[k]; } this._arv(g, nye); this._byttI(g, nye); return nye; }

  // ---------- fjerne og flytte ----------
  fjern(x) { const { w } = this; if (w.ledd.includes(x)) { const i = this._finnLedd(x); w.remove(x); if (i >= 0) this.bygg.ledd.splice(i, 1); return; } w.remove(x); this._ut(x.gruppe || x.id); }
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
    const fl = (x, y) => { const q = rot(da, x - p[0], y - p[1]); return [p[0] + q[0] + dx, p[1] + q[1] + dy]; }, j = this.w.save(), ids = new Set([...ting].map(t => t.gruppe || t.id)), nye = new Map(), ut = []; for (const o of j.ting) if (ids.has(o.id)) { const { id, laast, merke, ...r } = o; const [x, y] = fl(o.x, o.y), n = { ...r, x, y, ...(da && { a: (o.a || 0) + da }) }, t = this.w.add(n); if (t) { nye.set(id, t); ut.push(t); this._innDel(t, n); } }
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
    const x = a.x ?? l.a.x, y = a.y ?? l.a.y, p = a.flate && a.lokal ? rot(a.a || 0, ...l.la) : l.la; b.ledd.push({ type: l.type, x: a.lokal || !a.flate ? x + p[0] : l.x, y: a.lokal || !a.flate ? y + p[1] : l.y, ai: l.a.id, bi: l.b?.id || 0, ...(l.fart && { fart: l.fart, maks: l.maks }) });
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
