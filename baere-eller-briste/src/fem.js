// Styrkeregning i skiver (plan spenning) med trekanter av andre orden. Regnes ferdig én gang per form,
// så hver ny belastning bare koster én rask løsning. Kreftene inn trenger ikke være i balanse:
// det som mangler, blir til akselerasjon, akkurat som for en ekte kloss (d'Alembert).
// Enheter er SI: meter, newton, pascal. x, y er i formens eget koordinatsystem.
import { mesh } from './mesh.js';

export class Fem {
  // flate: [ytterring, hull …] i meter. nu: Poissons tall. opts går videre til nettet.
  constructor(flate, nu = .35, opts = {}) { this.nu = nu; if (opts.som) this._som(opts.som, opts.x, opts.y); else this._nett(flate, opts); this._bygg(); }
  // Samme trekanter som før, men punktene har flyttet seg. Da har alt som hører til et punkt fortsatt samme nummer.
  _som(f, x, y) { for (const k of ['ne', 'nv', 'n', 'h', 'el', 'edges', 'onEdge', 'edgeNodes', '_nbp']) this[k] = f[k]; this.x = x; this.y = y; this.hakk = []; this.A0 = f.A0 || Float64Array.from({ length: f.ne }, (_, k) => f.G[7 * k + 6]); this.edgeW = new Float64Array(this.n); this.omkrets = 0; this._kanter(); }
  _kanter() { const E = this.edges; for (let i = 0; i < E.length; i += 3) { const l = Math.hypot(this.x[E[i]] - this.x[E[i + 2]], this.y[E[i]] - this.y[E[i + 2]]); this.edgeW[E[i]] += l / 6; this.edgeW[E[i + 2]] += l / 6; this.edgeW[E[i + 1]] += l * 2 / 3; this.omkrets += l; } }
  _nett(flate, opts) {
    const m = opts.mesh || mesh(flate, opts), nv = m.x.length, tri = m.tri, ne = tri.length / 3; this.ne = ne; this.h = m.h;
    // Midtpunkter på kantene → seks punkter per trekant
    const em = new Map(), el = new Int32Array(ne * 6), X = [...m.x], Y = [...m.y], N = 1 << 20, cnt = [];
    for (let e = 0; e < ne; e++) for (let k = 0; k < 3; k++) { const a = tri[e * 3 + k], b = tri[e * 3 + (k + 1) % 3]; el[e * 6 + k] = a; const key = a < b ? a * N + b : b * N + a; let id = em.get(key); if (id === undefined) { id = X.length; em.set(key, id); X.push((X[a] + X[b]) / 2); Y.push((Y[a] + Y[b]) / 2); cnt[id] = 0; } cnt[id]++; el[e * 6 + 3 + k] = id; }
    const n = this.n = X.length; this.nv = nv;
    // Nummerering som gir smalt bånd (Cuthill–McKee baklengs)
    const nb = Array.from({ length: n }, () => new Set()); for (let e = 0; e < ne; e++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (i !== j) nb[el[e * 6 + i]].add(el[e * 6 + j]);
    const ord = rcm(nb), pos = new Int32Array(n); ord.forEach((v, i) => { pos[v] = i; });
    this.x = new Float64Array(n); this.y = new Float64Array(n); for (let v = 0; v < n; v++) { this.x[pos[v]] = X[v]; this.y[pos[v]] = Y[v]; } for (let i = 0; i < el.length; i++) el[i] = pos[el[i]]; this.el = el;
    // Randen som kanter [hjørne, midt, hjørne], orientert med materialet til venstre
    const ed = []; for (let e = 0; e < ne; e++) for (let k = 0; k < 3; k++) { const a = tri[e * 3 + k], b = tri[e * 3 + (k + 1) % 3], id = em.get(a < b ? a * N + b : b * N + a); if (cnt[id] === 1) ed.push(pos[a], pos[id], pos[b]); } this.edges = Int32Array.from(ed);
    this.edgeW = new Float64Array(n); this.onEdge = new Uint8Array(n); this.omkrets = 0; this._kanter(); for (const i of ed) this.onEdge[i] = 1; // tykk (under): hvor tykt stoffet er i snitt. For en lang stav er det høyden
    this.edgeNodes = Int32Array.from([...Array(n).keys()].filter(i => this.onEdge[i]));

    // Skarpe innvendige hjørner. Der er spenningen i teorien uendelig, så det som teller, er bruddseighet: K = k·σ i punktet.
    // k = 1,06·√(trekantstørrelse) er kalibrert mot kantsprekk i strekk (test/fasit.mjs, innen ±10 %).
    this.hakk = []; for (const [hx, hy, w, rho] of m.hakk || []) { let b = -1; for (let i = 0; i < n; i++) if ((this.x[i] - hx) ** 2 + (this.y[i] - hy) ** 2 < (this.h * .02) ** 2) { b = i; break; } if (b < 0) continue; let q = 0, c = 0; for (let e = 0; e < ne; e++) for (let k = 0; k < 3; k++) if (el[e * 6 + k] === b) { const [i, j, l] = [el[e * 6], el[e * 6 + 1], el[e * 6 + 2]]; q += Math.abs((this.x[j] - this.x[i]) * (this.y[l] - this.y[i]) - (this.x[l] - this.x[i]) * (this.y[j] - this.y[i])) / 2; c++; } if (c) this.hakk.push({ i: b, w, rho, k: 1.06 * w * Math.sqrt(Math.sqrt(q / c * 2.309)) }); }

    const nbp = this._nbp = Int32Array.from({ length: n }, (_, v) => v); for (let e = 0; e < ne; e++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const a = el[e * 6 + i], b = el[e * 6 + j]; if (b < nbp[a]) nbp[a] = b; }
  }
  // Stivhet og masse
  _bygg() {
    const { x, y, n, ne, el, nu, _nbp: nbp } = this, D0 = 1 / (1 - nu * nu), D1 = nu * D0, D2 = (1 - nu) / 2 * D0, first = new Int32Array(2 * n);
    for (let v = 0; v < n; v++) first[2 * v] = first[2 * v + 1] = 2 * nbp[v];
    const ptr = new Int32Array(2 * n + 1); for (let i = 0; i < 2 * n; i++) ptr[i + 1] = ptr[i] + i - first[i] + 1; const K = new Float64Array(ptr[2 * n]); this.first = first; this.ptr = ptr;
    const m1 = this.m1 = new Float64Array(n), mx = this.mx = new Float64Array(n), my = this.my = new Float64Array(n), G = this.G = new Float64Array(ne * 7); let A = 0, Sx = 0, Sy = 0, J = 0; const ke = new Float64Array(144), dN = new Float64Array(12);
    for (let e = 0; e < ne; e++) {
      const v = el.subarray(e * 6, e * 6 + 6), x1 = x[v[0]], y1 = y[v[0]], x2 = x[v[1]], y2 = y[v[1]], x3 = x[v[2]], y3 = y[v[2]], d = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1), a = d / 2;
      const b1 = (y2 - y3) / d, b2 = (y3 - y1) / d, b3 = (y1 - y2) / d, c1 = (x3 - x2) / d, c2 = (x1 - x3) / d, c3 = (x2 - x1) / d; G.set([b1, b2, b3, c1, c2, c3, a], e * 7); ke.fill(0);
      for (let g = 0; g < 3; g++) { // tre punkter midt på kantene er nøyaktig her
        const L1 = g === 2 ? 0 : .5, L2 = g === 1 ? 0 : .5, L3 = g === 0 ? 0 : .5; shape(dN, L1, L2, L3, b1, b2, b3, c1, c2, c3); const w = a / 3;
        for (let i = 0; i < 6; i++) { const ix = dN[2 * i], iy = dN[2 * i + 1]; for (let j = 0; j < 6; j++) { const jx = dN[2 * j], jy = dN[2 * j + 1]; const o = (2 * i) * 12 + 2 * j; ke[o] += w * (ix * D0 * jx + iy * D2 * jy); ke[o + 1] += w * (ix * D1 * jy + iy * D2 * jx); ke[o + 12] += w * (iy * D1 * jx + ix * D2 * jy); ke[o + 13] += w * (iy * D0 * jy + ix * D2 * jx); } }
      }
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) { const r = 2 * v[i] + p, s = 2 * v[j] + q; if (s <= r) K[ptr[r] + s - first[r]] += ke[(2 * i + p) * 12 + 2 * j + q]; }
      A += a; const gx = (x1 + x2 + x3) / 3, gy = (y1 + y2 + y3) / 3; Sx += a * gx; Sy += a * gy;
      // Massematrisen ganget med 1, x og y (feltene er lineære, så dette er nøyaktig)
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const mij = M6[i * 6 + j] * a / 180; m1[v[i]] += mij; mx[v[i]] += mij * x[v[j]]; my[v[i]] += mij * y[v[j]]; }
    }
    this.area = A; this.tykk = 2 * A / this.omkrets; this.cx = Sx / A; this.cy = Sy / A; for (let i = 0; i < n; i++) J += x[i] * mx[i] + y[i] * my[i]; this.J = J - A * (this.cx ** 2 + this.cy ** 2);
    // Lås tre bevegelser et sted (belastningen er alltid i balanse, så låsen tar ingen krefter)
    let p0 = 0, p1 = 0, best = -1; for (let i = 0; i < n; i++) { const q = Math.hypot(x[i] - this.cx, y[i] - this.cy); if (q > best) { best = q; p0 = i; } } best = -1; for (let i = 0; i < n; i++) { const q = Math.hypot(x[i] - x[p0], y[i] - y[p0]); if (q > best) { best = q; p1 = i; } }
    const wide = Math.abs(x[p1] - x[p0]) > Math.abs(y[p1] - y[p0]); this.pins = [2 * p0, 2 * p0 + 1, 2 * p1 + (wide ? 1 : 0)]; let big = 0; for (let i = 0; i < 2 * n; i++) big = Math.max(big, K[ptr[i + 1] - 1]); for (const p of this.pins) K[ptr[p + 1] - 1] += big * 1e7;
    factor(K, first, ptr, 2 * n); this.K = K; this.f = new Float64Array(2 * n);
    // Vekter for å jevne spenningen ut i punktene
    this.wn = new Float64Array(n); for (let e = 0; e < ne; e++) for (let i = 0; i < 6; i++) this.wn[el[e * 6 + i]] += G[e * 7 + 6];
  }

  // laster: [{x, y, fx, fy, w}] der w er halve bredden lasten fordeles over. inni: true fordeler over materialet rundt punktet (bolt).
  // Gir { u: [ux, uy …] for E·t = 1, s: [sxx, syy, sxy …] for t = 1 }. Del på E·t og t etterpå.
  // glidd: varig tøyning (exx, eyy, gxy) i NP punkter per trekant. Tøyningen er lineær inni en trekant, men det er ikke
  // glidningen, og med mange punkter ser selv én trekant i høyden at bare ytterst har gitt etter.
  // Et er E·t, for glidningen er i ekte mål mens resten er for E·t = 1.
  solve(laster, omega2rho = 0, out, glidd = null, Et = 1) {
    const { n, x, y, f, cx, cy, area: A, J, m1, mx, my } = this; f.fill(0); let Fx = 0, Fy = 0, M = 0;
    for (const l of laster) this.spread(l, f); if (glidd) this._glidd(glidd, Et, f);
    for (let i = 0; i < n; i++) { Fx += f[2 * i]; Fy += f[2 * i + 1]; M += (x[i] - cx) * f[2 * i + 1] - (y[i] - cy) * f[2 * i]; }
    const ax = Fx / A, ay = Fy / A, al = M / J; // akselerasjon per flatetetthet
    for (let i = 0; i < n; i++) { const rx = mx[i] - cx * m1[i], ry = my[i] - cy * m1[i]; f[2 * i] -= ax * m1[i] - al * ry - omega2rho * rx; f[2 * i + 1] -= ay * m1[i] + al * rx - omega2rho * ry; }
    solveInPlace(this.K, this.first, this.ptr, 2 * n, f);
    // Ta ut stiv bevegelse, så forskyvningen måles rundt tyngdepunktet
    let ux = 0, uy = 0, r = 0; for (let i = 0; i < n; i++) { ux += m1[i] * f[2 * i]; uy += m1[i] * f[2 * i + 1]; } ux /= A; uy /= A; for (let i = 0; i < n; i++) r += (mx[i] - cx * m1[i]) * f[2 * i + 1] - (my[i] - cy * m1[i]) * f[2 * i]; r /= J;
    const u = out?.u || new Float32Array(2 * n), s = out?.s || new Float32Array(3 * n); for (let i = 0; i < n; i++) { u[2 * i] = f[2 * i] - ux + r * (y[i] - cy); u[2 * i + 1] = f[2 * i + 1] - uy - r * (x[i] - cx); }
    this.stress(f, s); if (glidd) this._trekk(glidd, Et, s); return { u, s };
  }
  // Kreftene som skal til for at formen skal ta igjen glidningen: ∫ Bᵀ·D·e
  _glidd(e, Et, f) {
    const { el, G, ne, nu } = this, D0 = Et / (1 - nu * nu), D1 = nu * D0, D2 = (1 - nu) / 2 * D0, dN = this._dN || (this._dN = new Float64Array(12));
    for (let k = 0, m = 18; k < ne; k++, m += 18) { const o = k * 7, q = k * 6; for (let g = 6; g < NP; g++, m += 3) { const a = e[m], b = e[m + 1], c = e[m + 2]; if (!a && !b && !c) continue; const w = G[o + 6] * WP[g], L = LP[g]; shape(dN, L[0], L[1], L[2], G[o], G[o + 1], G[o + 2], G[o + 3], G[o + 4], G[o + 5]); const sx = w * (D0 * a + D1 * b), sy = w * (D1 * a + D0 * b), t = w * D2 * c; for (let i = 0; i < 6; i++) { const j = el[q + i], dx = dN[2 * i], dy = dN[2 * i + 1]; f[2 * j] += dx * sx + dy * t; f[2 * j + 1] += dy * sy + dx * t; } } }
  }
  // Spenningen er bare det som er igjen av tøyningen når glidningen er trukket fra
  _trekk(e, Et, s) { const { el, G, ne, nu, wn } = this, D0 = Et / (1 - nu * nu), D1 = nu * D0, D2 = (1 - nu) / 2 * D0; for (let k = 0; k < ne; k++) for (let g = 0; g < 6; g++) { const m = 3 * NP * k + 3 * g, a = e[m], b = e[m + 1], c = e[m + 2]; if (!a && !b && !c) continue; const v = el[6 * k + g], w = G[7 * k + 6] / wn[v]; s[3 * v] -= w * (D0 * a + D1 * b); s[3 * v + 1] -= w * (D1 * a + D0 * b); s[3 * v + 2] -= w * D2 * c; } }
  // Tøyningen i de NP punktene i hver trekant, når punktene har flyttet seg u. ekte: tåler at stoffet også har dreid seg (Green–Lagrange),
  // så det ikke blir lengre av å svinge. vri får hvor mye hver trekant har dreid seg.
  toyning(u, ut, ekte = false, vri = null) {
    const { el, G, ne } = this, dN = this._dN || (this._dN = new Float64Array(12)); for (let k = 0, m = 0; k < ne; k++) { const o = 7 * k, q = 6 * k; for (let g = 0; g < NP; g++, m += 3) { const L = LP[g]; let a = 0, b = 0, c = 0, d = 0; shape(dN, L[0], L[1], L[2], G[o], G[o + 1], G[o + 2], G[o + 3], G[o + 4], G[o + 5]); for (let i = 0; i < 6; i++) { const j = 2 * el[q + i], dx = dN[2 * i], dy = dN[2 * i + 1]; a += dx * u[j]; b += dy * u[j + 1]; c += dy * u[j]; d += dx * u[j + 1]; }
      ut[m] = a; ut[m + 1] = b; ut[m + 2] = c + d; if (ekte) { ut[m] += (a * a + d * d) / 2; ut[m + 1] += (b * b + c * c) / 2; ut[m + 2] += a * c + d * b; } if (vri) vri[k] = (g ? vri[k] : 0) + WP[g] * (d - c) / 2; } } return ut;
  }

  // Massematrisen ganger en bevegelse (tetthet 1 per flate), og stivheten baklengs. Brukes av tone.js
  masse(v, ut) { const { ne, el, G } = this; ut.fill(0); for (let e = 0; e < ne; e++) { const a = G[e * 7 + 6] / 180, o = e * 6; for (let i = 0; i < 6; i++) { let x = 0, y = 0; for (let j = 0; j < 6; j++) { const m = M6[i * 6 + j], k = el[o + j]; x += m * v[2 * k]; y += m * v[2 * k + 1]; } const k = el[o + i]; ut[2 * k] += a * x; ut[2 * k + 1] += a * y; } } return ut; }
  los(f) { solveInPlace(this.K, this.first, this.ptr, 2 * this.n, f); return f; }

  // Knekking: K·x = −λ·Kσ·x. Trykk gjør formen mykere sidelengs, og ved λ = 1 har den ingen stivhet igjen.
  // Gitt spenningen s (Pa / E) finnes den utbøyningen som er nærmest å gi etter, og mu = last / knekklast. Det gjelder like mye en
  // hel søyle som ett skråstag inni et fagverk. a holdes i ro, b kan ikke gå på tvers av linja fra a.
  // innspent: a kan heller ikke rotere, og b er fri. fot: andre punkter som står på det samme som a eller b. Der holder friksjonen,
  // så de kan ikke gli. Står foten på det samme som a (fast), kan den heller ikke synke eller løfte seg.
  // start: forrige svar { x, kx }, eller bare en gjetning { x }. m: hvor mange løsninger det får koste (Lanczos i energien til K).
  knekkform(s, a, b, { innspent = false, fot = [], start = null, m = 12 } = {}) {
    const N = 2 * this.n, L = Math.hypot(b.x - a.x, b.y - a.y), V = [], KV = [], H = [], g = this._g1 || (this._g1 = new Float64Array(N)), prikk = (p, q) => { let r = 0; for (let i = 0; i < N; i++) r += p[i] * q[i]; return r; };
    const ta = (v, kv) => { for (let o = 0; o < 2; o++) for (let i = 0; i < V.length; i++) { const c = prikk(V[i], kv), p = V[i], q = KV[i]; if (c) for (let k = 0; k < N; k++) { v[k] -= c * p[k]; kv[k] -= c * q[k]; } } const e = prikk(v, kv); if (!(e > 1e-24 * (this._e0 || 0)) || !Number.isFinite(e)) return false; const l = 1 / Math.sqrt(e); for (let k = 0; k < N; k++) { v[k] *= l; kv[k] *= l; } V.push(v); KV.push(kv); return true; };
    this._e0 = 0; if (start?.kx) { if (!ta(Float64Array.from(start.x), Float64Array.from(start.kx))) return null; } else { const y = this._trykk(s, start.x, new Float64Array(N)), kv = this._holdt(y, a, b, innspent, fot); if (!ta(y, kv)) return null; }
    for (let j = 0; ; j++) { this._trykk(s, V[j], g); for (let i = 0; i <= j; i++) (H[i] ||= [])[j] = (H[j] ||= [])[i] = prikk(V[i], g); if (j + 1 >= m) break; const y = Float64Array.from(g), kv = this._holdt(y, a, b, innspent, fot); this._e0 = Math.max(this._e0, prikk(y, kv)); if (!ta(y, kv)) break; }
    const { d, Q } = egen(H); let q = 0; for (let i = 1; i < d.length; i++) if (d[i] > d[q]) q = i; const x = new Float64Array(N), kx = new Float64Array(N); for (let i = 0; i < V.length; i++) { const c = Q[i][q]; for (let k = 0; k < N; k++) { x[k] += c * V[i][k]; kx[k] += c * KV[i][k]; } }
    let topp = 0, stor = 0; for (let i = 0; i < this.n; i++) { const r = Math.hypot(x[2 * i], x[2 * i + 1]); if (r > stor) { stor = r; topp = i; } } if (!(stor > 0)) return null; for (let k = 0; k < N; k++) { x[k] /= stor; kx[k] /= stor; } return { mu: d[q], x, kx, topp, L };
  }
  // Kreftene et trykk gir når formen bøyer seg som x: f = −Kσ·x
  _trykk(s, x, f) {
    const { el, G, ne } = this; f.fill(0); const dN = this._dN || (this._dN = new Float64Array(12));
    for (let e = 0; e < ne; e++) {
      const o = e * 7, q = e * 6, w = G[o + 6] / 3;
      for (let g = 0; g < 3; g++) { shape(dN, g === 1 ? 0 : .5, g === 2 ? 0 : .5, g === 0 ? 0 : .5, G[o], G[o + 1], G[o + 2], G[o + 3], G[o + 4], G[o + 5]); const v = el[q + 3 + g], xx = s[3 * v], yy = s[3 * v + 1], xy = s[3 * v + 2]; let ax = 0, ay = 0, bx = 0, by = 0; for (let i = 0; i < 6; i++) { const k = el[q + i], dx = dN[2 * i], dy = dN[2 * i + 1]; ax += dx * x[2 * k]; ay += dy * x[2 * k]; bx += dx * x[2 * k + 1]; by += dy * x[2 * k + 1]; } const hx = w * (xx * ax + xy * ay), hy = w * (xy * ax + yy * ay), jx = w * (xx * bx + xy * by), jy = w * (xy * bx + yy * by); for (let i = 0; i < 6; i++) { const k = el[q + i]; f[2 * k] -= dN[2 * i] * hx + dN[2 * i + 1] * hy; f[2 * k + 1] -= dN[2 * i] * jx + dN[2 * i + 1] * jy; } }
    } return f;
  }
  // Løs K·y = f når a, b og føttene holder igjen. f blir til y. Gir kreftene i balanse, altså K·y.
  _holdt(f, a, b, innspent, fot) {
    const { n } = this; let Fx = 0, Fy = 0, M = 0; for (let i = 0; i < n; i++) { Fx += f[2 * i]; Fy += f[2 * i + 1]; M += (this.x[i] - a.x) * f[2 * i + 1] - (this.y[i] - a.y) * f[2 * i]; } const L2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, L = Math.sqrt(L2), nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
    if (innspent) this.spread({ ...a, fx: -Fx, fy: -Fy, m: -M, inni: true }, f); else { const R = -M / L; this.spread({ ...b, fx: R * nx, fy: R * ny }, f); this.spread({ ...a, fx: -Fx - R * nx, fy: -Fy - R * ny }, f); }
    const kv = Float64Array.from(f); solveInPlace(this.K, this.first, this.ptr, 2 * n, f);
    // Legg formen tilbake så endene (eller den innspente enden) står stille
    const ia = this._naermest(a), ib = this._naermest(b); let r; if (innspent) { let t = 0, c = 0; for (let i = 0; i < n; i++) { const d = (this.x[i] - a.x) ** 2 + (this.y[i] - a.y) ** 2; if (d < (a.w * 1.2) ** 2 + (this.h * .8) ** 2) { t += (this.x[i] - this.x[ia]) * (f[2 * i + 1] - f[2 * ia + 1]) - (this.y[i] - this.y[ia]) * (f[2 * i] - f[2 * ia]); c += (this.x[i] - this.x[ia]) ** 2 + (this.y[i] - this.y[ia]) ** 2; } } r = c ? t / c : 0; } else r = ((f[2 * ib] - f[2 * ia]) * nx + (f[2 * ib + 1] - f[2 * ia + 1]) * ny) / Math.hypot(this.x[ib] - this.x[ia], this.y[ib] - this.y[ia]);
    const ux = f[2 * ia], uy = f[2 * ia + 1]; for (let i = 0; i < n; i++) { f[2 * i] += r * (this.y[i] - this.y[ia]) - ux; f[2 * i + 1] += -r * (this.x[i] - this.x[ia]) - uy; }
    if (!innspent && fot?.length) { const H = this._hold(a, b, fot, nx, ny, L, ia, ib), w = H.i.map(([i, ux, uy]) => f[2 * i] * ux + f[2 * i + 1] * uy), l = losLiten(H.G, w); for (let j = 0; j < H.z.length; j++) if (Number.isFinite(l[j])) { const z = H.z[j], k = H.k[j]; for (let i = 0; i < 2 * n; i++) { f[i] -= l[j] * z[i]; kv[i] -= l[j] * k[i]; } } }
    return kv;
  }
  // Hvor mye formen gir seg når en fot dyttes med kraft 1, sidelengs eller langs, og a og b holder igjen
  _hold(a, b, fot, nx, ny, L, ia, ib) {
    const I = fot.map(p => this._naermest(p)), key = ia + ',' + ib + ':' + I.join() + fot.map(p => +!!p.langs).join(''); if (this._hk?.key === key) return this._hk; const n = this.n, z = [], kz = [], ut = [], ex = ny, ey = -nx;
    const D = Math.hypot(this.x[ib] - this.x[ia], this.y[ib] - this.y[ia]), last = (p, w, fx, fy, v) => this.spread({ x: p.x, y: p.y, w, fx, fy }, v), los = (p, i, ux, uy, bn, an, ae) => {
      const v = new Float64Array(2 * n); last(p, a.w, ux, uy, v); last(b, b.w, bn * nx, bn * ny, v); last(a, a.w, an * nx + ae * ex, an * ny + ae * ey, v); kz.push(Float64Array.from(v)); solveInPlace(this.K, this.first, this.ptr, 2 * n, v);
      const r = ((v[2 * ib] - v[2 * ia]) * nx + (v[2 * ib + 1] - v[2 * ia + 1]) * ny) / D, x0 = v[2 * ia], y0 = v[2 * ia + 1]; for (let k = 0; k < n; k++) { v[2 * k] += r * (this.y[k] - this.y[ia]) - x0; v[2 * k + 1] += -r * (this.x[k] - this.x[ia]) - y0; } z.push(v); ut.push([i, ux, uy]);
    };
    for (let j = 0; j < fot.length; j++) { if (fot[j].langs) { los(fot[j], I[j], ex, ey, 0, 0, -1); continue; } /* b kan heller ikke gli langs linja */ if (I[j] === ia || I[j] === ib || I.indexOf(I[j]) < j) continue; const p = fot[j], dx = p.x - a.x, dy = p.y - a.y, q = (dx * ex + dy * ey) / L, d = (dx * nx + dy * ny) / L; los(p, I[j], nx, ny, -q, q - 1, 0); if (p.fast) los(p, I[j], ex, ey, d, -d, -1); }
    return (this._hk = { key, z, k: kz, i: ut, G: ut.map(([i, ux, uy]) => z.map(v => v[2 * i] * ux + v[2 * i + 1] * uy)) });
  }
  _naermest(p) { let b = 0, bd = Infinity; for (let i = 0; i < this.n; i++) { const d = (this.x[i] - p.x) ** 2 + (this.y[i] - p.y) ** 2; if (d < bd) { bd = d; b = i; } } return b; }

  spread(l, f) {
    const { x, y } = this, w = Math.max(l.w || 0, this.h * .55); let sum = 0; const ids = l.inni ? null : this.edgeNodes, W = l.inni ? this.m1 : this.edgeW, m = ids ? ids.length : this.n; const pick = this._p || (this._p = []), pw = this._q || (this._q = []); pick.length = pw.length = 0;
    for (let grow = w, t = 0; t < 6 && sum <= 0; t++, grow *= 1.8) { pick.length = pw.length = 0; for (let k = 0; k < m; k++) { const i = ids ? ids[k] : k, d = ((x[i] - l.x) ** 2 + (y[i] - l.y) ** 2) / (grow * grow); if (d < 1) { const q = W[i] * (1 - d); if (q > 0) { pick.push(i); pw.push(q); sum += q; } } } }
    if (sum <= 0) { let b = 0, bd = Infinity; for (const i of this.edgeNodes) { const d = (x[i] - l.x) ** 2 + (y[i] - l.y) ** 2; if (d < bd) { bd = d; b = i; } } pick.push(b); pw.push(sum = 1); }
    // Fordelingen skal ha samme moment som punktkraften: legg til et lite kraftpar over de samme punktene
    let mx = 0, my = 0, rr = 0; for (let k = 0; k < pick.length; k++) { pw[k] /= sum; mx += pw[k] * x[pick[k]]; my += pw[k] * y[pick[k]]; } for (let k = 0; k < pick.length; k++) rr += pw[k] * ((x[pick[k]] - mx) ** 2 + (y[pick[k]] - my) ** 2);
    const c = rr > 1e-18 ? ((l.x - mx) * l.fy - (l.y - my) * l.fx + (l.m || 0)) / rr : 0; for (let k = 0; k < pick.length; k++) { const i = pick[k]; f[2 * i] += pw[k] * (l.fx - c * (y[i] - my)); f[2 * i + 1] += pw[k] * (l.fy + c * (x[i] - mx)); }
  }

  stress(u, s) {
    const { el, G, ne, nu, wn } = this, D0 = 1 / (1 - nu * nu), D1 = nu * D0, D2 = (1 - nu) / 2 * D0; s.fill(0);
    for (let e = 0; e < ne; e++) {
      const o = e * 7, b1 = G[o], b2 = G[o + 1], b3 = G[o + 2], c1 = G[o + 3], c2 = G[o + 4], c3 = G[o + 5], a = G[o + 6], q = e * 6;
      const i1 = el[q], i2 = el[q + 1], i3 = el[q + 2], i4 = el[q + 3], i5 = el[q + 4], i6 = el[q + 5];
      for (let k = 0; k < 6; k++) {
        const L1 = k === 0 ? 1 : k === 3 || k === 5 ? .5 : 0, L2 = k === 1 ? 1 : k === 3 || k === 4 ? .5 : 0, L3 = k === 2 ? 1 : k === 4 || k === 5 ? .5 : 0;
        const n1 = 4 * L1 - 1, n2 = 4 * L2 - 1, n3 = 4 * L3 - 1; let xx = 0, yy = 0, xy = 0;
        const X1 = n1 * b1, Y1 = n1 * c1, X2 = n2 * b2, Y2 = n2 * c2, X3 = n3 * b3, Y3 = n3 * c3, X4 = 4 * (L1 * b2 + L2 * b1), Y4 = 4 * (L1 * c2 + L2 * c1), X5 = 4 * (L2 * b3 + L3 * b2), Y5 = 4 * (L2 * c3 + L3 * c2), X6 = 4 * (L3 * b1 + L1 * b3), Y6 = 4 * (L3 * c1 + L1 * c3);
        xx = X1 * u[2 * i1] + X2 * u[2 * i2] + X3 * u[2 * i3] + X4 * u[2 * i4] + X5 * u[2 * i5] + X6 * u[2 * i6];
        yy = Y1 * u[2 * i1 + 1] + Y2 * u[2 * i2 + 1] + Y3 * u[2 * i3 + 1] + Y4 * u[2 * i4 + 1] + Y5 * u[2 * i5 + 1] + Y6 * u[2 * i6 + 1];
        xy = Y1 * u[2 * i1] + Y2 * u[2 * i2] + Y3 * u[2 * i3] + Y4 * u[2 * i4] + Y5 * u[2 * i5] + Y6 * u[2 * i6] + X1 * u[2 * i1 + 1] + X2 * u[2 * i2 + 1] + X3 * u[2 * i3 + 1] + X4 * u[2 * i4 + 1] + X5 * u[2 * i5 + 1] + X6 * u[2 * i6 + 1];
        const v = el[q + k], w = a / wn[v]; s[3 * v] += w * (D0 * xx + D1 * yy); s[3 * v + 1] += w * (D1 * xx + D0 * yy); s[3 * v + 2] += w * D2 * xy;
      }
    }
  }

  // Finn trekanten rundt et punkt. Gir -1 utenfor.
  find(px, py) {
    if (!this._g) this._index(); const g = this._g, i = Math.floor((px - g.x0) / g.c), j = Math.floor((py - g.y0) / g.c); if (i < 0 || j < 0 || i >= g.w || j >= g.hh) return -1; const L = g.b[i + j * g.w]; if (!L) return -1;
    for (const e of L) { const o = e * 7, v = e * 6, G = this.G, dx = px - this.x[this.el[v]], dy = py - this.y[this.el[v]], l2 = G[o + 1] * dx + G[o + 4] * dy, l3 = G[o + 2] * dx + G[o + 5] * dy, l1 = 1 - l2 - l3; if (l1 > -1e-6 && l2 > -1e-6 && l3 > -1e-6) { this.L1 = l1; this.L2 = l2; this.L3 = l3; return e; } }
    return -1;
  }
  _index() { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < this.n; i++) { x0 = Math.min(x0, this.x[i]); y0 = Math.min(y0, this.y[i]); x1 = Math.max(x1, this.x[i]); y1 = Math.max(y1, this.y[i]); } const c = this.h * 1.2, w = Math.ceil((x1 - x0) / c) + 1, hh = Math.ceil((y1 - y0) / c) + 1, b = new Array(w * hh); for (let e = 0; e < this.ne; e++) { const v = this.el.subarray(e * 6, e * 6 + 3), xs = [...v].map(i => this.x[i]), ys = [...v].map(i => this.y[i]); for (let j = Math.floor((Math.min(...ys) - y0) / c); j <= Math.floor((Math.max(...ys) - y0) / c); j++) for (let i = Math.floor((Math.min(...xs) - x0) / c); i <= Math.floor((Math.max(...xs) - x0) / c); i++) (b[i + j * w] ||= []).push(e); } this._g = { x0, y0, c, w, hh, b }; }
  // Verdien av et felt med k tall per punkt, i punktet (px, py). null utenfor.
  sample(field, k, px, py) { const e = this.find(px, py); if (e < 0) return null; const { L1, L2, L3 } = this, N = [L1 * (2 * L1 - 1), L2 * (2 * L2 - 1), L3 * (2 * L3 - 1), 4 * L1 * L2, 4 * L2 * L3, 4 * L3 * L1], o = new Array(k).fill(0); for (let i = 0; i < 6; i++) { const v = this.el[e * 6 + i]; for (let c = 0; c < k; c++) o[c] += N[i] * field[k * v + c]; } return o; }

  // Snitt fra a til b: spenning på snittflaten og resultantene N (strekk +), V og M om snittets midte. s må være i Pa, t i meter.
  section(s, t, ax, ay, bx, by, m = 160) {
    const L = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / L, ty = (by - ay) / L, nx = ty, ny = -tx, pts = []; let i0 = -1, i1 = -1;
    for (let i = 0; i < m; i++) { const q = (i + .5) / m * L, v = this.sample(s, 3, ax + tx * q, ay + ty * q); if (v) { if (i0 < 0) i0 = i; i1 = i; const px = v[0] * nx + v[2] * ny, py = v[2] * nx + v[1] * ny; pts.push({ q, sn: px * nx + py * ny, st: px * tx + py * ty }); } else if (i0 >= 0) break; }
    if (pts.length < 2) return null; const d = L / m; let N = 0, V = 0; for (const p of pts) { N += p.sn * d; V += p.st * d; } const mid = (pts[0].q + pts[pts.length - 1].q) / 2; let M = 0; for (const p of pts) M += p.sn * (p.q - mid) * d;
    return { N: N * t, V: V * t, M: M * t, pts, q0: i0 / m * L, q1: (i1 + 1) / m * L, L };
  }
}

function shape(o, L1, L2, L3, b1, b2, b3, c1, c2, c3) { const p = (4 * L1 - 1), q = (4 * L2 - 1), r = (4 * L3 - 1); o[0] = p * b1; o[1] = p * c1; o[2] = q * b2; o[3] = q * c2; o[4] = r * b3; o[5] = r * c3; o[6] = 4 * (L1 * b2 + L2 * b1); o[7] = 4 * (L1 * c2 + L2 * c1); o[8] = 4 * (L2 * b3 + L3 * b2); o[9] = 4 * (L2 * c3 + L3 * c2); o[10] = 4 * (L3 * b1 + L1 * b3); o[11] = 4 * (L3 * c1 + L1 * c3); }
// Punktene i en trekant der vi holder styr på glidningen. De seks første er nettets egne og er bare til for å vise riktig spenning. De ni andre
// deler trekanten i fire små, og da blir momentet nøyaktig både når alt fjærer og når hele tverrsnittet flyter (1,5 ganger mer for et rektangel).
export const LP = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.75, .25, 0], [.25, .75, 0], [0, .75, .25], [0, .25, .75], [.25, 0, .75], [.75, 0, .25], [.5, .25, .25], [.25, .5, .25], [.25, .25, .5]];
export const NP = LP.length, WP = LP.map((_, i) => (i < 6 ? 0 : i < 12 ? 1 / 12 : 1 / 6));
// Massematrise for seks punkter, ganges med A/180
const M6 = [6, -1, -1, 0, -4, 0, -1, 6, -1, 0, 0, -4, -1, -1, 6, -4, 0, 0, 0, 0, -4, 32, 16, 16, -4, 0, 0, 16, 32, 16, 0, -4, 0, 16, 16, 32];

function rcm(nb) {
  const n = nb.length, deg = nb.map(s => s.size), seen = new Uint8Array(n), out = [];
  const bfs = s => { const lev = new Int32Array(n).fill(-1); lev[s] = 0; const q = [s]; for (let i = 0; i < q.length; i++) for (const w of nb[q[i]]) if (lev[w] < 0) { lev[w] = lev[q[i]] + 1; q.push(w); } return [q[q.length - 1], lev[q[q.length - 1]]]; };
  for (let s0 = 0; s0 < n; s0++) if (!seen[s0]) { let s = s0, d = -1; for (let k = 0; k < 4; k++) { const [e, l] = bfs(s); if (l <= d) break; d = l; s = e; } const q = [s]; seen[s] = 1; for (let i = 0; i < q.length; i++) { const v = q[i]; out.push(v); const w = [...nb[v]].filter(a => !seen[a]).sort((a, b) => deg[a] - deg[b]); for (const a of w) { seen[a] = 1; q.push(a); } } }
  return out.reverse();
}
// Cholesky for en matrise lagret radvis fra første element ulik null
function factor(K, first, ptr, n) {
  for (let i = 0; i < n; i++) {
    const fi = first[i], pi = ptr[i] - fi; let d = K[pi + i];
    for (let j = fi; j < i; j++) { const fj = first[j], pj = ptr[j] - fj, s = fi > fj ? fi : fj; let q = K[pi + j]; for (let k = s; k < j; k++) q -= K[pi + k] * K[pj + k]; q *= K[pj + j]; K[pi + j] = q; d -= q * q; }
    K[pi + i] = d > 0 ? 1 / Math.sqrt(d) : 0; // lagrer 1/diagonalen
  }
}
function solveInPlace(K, first, ptr, n, b) {
  for (let i = 0; i < n; i++) { const fi = first[i], pi = ptr[i] - fi; let q = b[i]; for (let k = fi; k < i; k++) q -= K[pi + k] * b[k]; b[i] = q * K[pi + i]; }
  for (let i = n - 1; i >= 0; i--) { const fi = first[i], pi = ptr[i] - fi, q = b[i] * K[pi + i]; b[i] = q; for (let k = fi; k < i; k++) b[k] -= K[pi + k] * q; }
}

// Hovedspenninger: [størst, minst, vinkelen til den største]
export function principal(xx, yy, xy) { const c = (xx + yy) / 2, r = Math.hypot((xx - yy) / 2, xy); return [c + r, c - r, .5 * Math.atan2(2 * xy, xx - yy)]; }
export const vonMises = (xx, yy, xy) => Math.sqrt(xx * xx - xx * yy + yy * yy + 3 * xy * xy);
// Retningen formen er lengst i, som [cos, sin]. Trefibrene går den veien
export function lengderetning(x, y, w) { let W = 0, X = 0, Y = 0, a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { const q = w ? w[i] : 1; W += q; X += q * x[i]; Y += q * y[i]; } X /= W; Y /= W; for (let i = 0; i < x.length; i++) { const q = w ? w[i] : 1, p = x[i] - X, r = y[i] - Y; a += q * p * p; b += q * r * r; c += q * p * r; } const v = Math.hypot(a - b, 2 * c) > .25 * (a + b) ? .5 * Math.atan2(2 * c, a - b) : 0; return [Math.cos(v), Math.sin(v)]; }
// Egenverdiene til en liten, symmetrisk matrise (Jacobi)
function egen(H) {
  const n = H.length, M = H.map(r => Array.from(r)), Q = M.map((_, i) => M.map((_, j) => +(i === j)));
  for (let s = 0; s < 40; s++) { let av = 0, di = 0; for (let i = 0; i < n; i++) { di += M[i][i] ** 2; for (let j = 0; j < i; j++) av += M[i][j] ** 2; } if (av <= 1e-22 * di) break; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) { const g = M[p][q]; if (!g) continue; const t = (M[q][q] - M[p][p]) / (2 * g), h = (t < 0 ? -1 : 1) / (Math.abs(t) + Math.hypot(1, t)), c = 1 / Math.hypot(1, h), z = h * c; for (let k = 0; k < n; k++) { const u = M[k][p], w = M[k][q]; M[k][p] = c * u - z * w; M[k][q] = z * u + c * w; } for (let k = 0; k < n; k++) { const u = M[p][k], w = M[q][k]; M[p][k] = c * u - z * w; M[q][k] = z * u + c * w; } for (let k = 0; k < n; k++) { const u = Q[k][p], w = Q[k][q]; Q[k][p] = c * u - z * w; Q[k][q] = z * u + c * w; } } }
  return { d: M.map((r, i) => r[i]), Q };
}
function losLiten(G, w) { const n = w.length, A = G.map((r, i) => [...r, w[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < n; k++) if (k !== i) { const m = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= m * A[i][j]; } } return A.map((r, i) => r[n] / r[i]); }
