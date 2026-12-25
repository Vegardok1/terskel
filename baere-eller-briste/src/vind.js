// Vind og vann rundt det du har tegnet. Strømmen regnes med gitter-Boltzmann (D2Q9, to avslapningstider og en enkel turbulensmodell) i et
// rutenett over bordet. Kreftene er bevegelsesmengden strømmen gir fra seg på kanten av hver ting, og de går rett inn i spenningsregningen.
// Strømmen er todimensjonal og mindre turbulent enn ekte vind, så kreftene er riktige på omtrent en femdel. Prøvd i test/vind.mjs.
export const STOFF = { luft: { rho: 1.225, navn: 'Luft' }, vann: { rho: 1000, navn: 'Vann' } };
const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1], CY = [0, 0, 1, 0, -1, 1, 1, -1, -1], MOT = [0, 3, 4, 1, 2, 7, 8, 5, 6], W0 = 4 / 9, W1 = 1 / 9, W2 = 1 / 36, UL = .1; // UL: farten på vinden i ruter per steg

export class Vind {
  // ramme: [x0, y0, x1, y1] i meter. nx: antall ruter bortover
  constructor([x0, y0, x1, y1], { nx = 168, stoff = 'luft', fart = 10, nu = .004, bakke = true } = {}) {
    this.dx = (x1 - x0) / nx; const ny = Math.max(24, Math.round((y1 - y0) / this.dx)); Object.assign(this, { x0, y0, nx: nx + 2, ny: ny + 2, stoff, fart, bakke, n: 0 }); const N = this.N = this.nx * this.ny; this.f = Array.from({ length: 9 }, () => new Float32Array(N)); this.g = Array.from({ length: 9 }, () => new Float32Array(N)); this.fast = new Int16Array(N); this.ux = new Float32Array(N); this.uy = new Float32Array(N); this.rho = new Float32Array(N).fill(1); this.vx = new Float32Array(N); this.vy = new Float32Array(N);
    this.wp = 1 / (3 * nu + .5); this.lam = .25; for (let i = 0; i < 9; i++) { const w = i ? (i < 5 ? W1 : W2) : W0, cu = 3 * CX[i] * UL; this.f[i].fill(w * (1 + cu + cu * cu / 2 - 1.5 * UL * UL)); this.g[i].set(this.f[i]); } this.ux.fill(UL); this.ri = new Float32Array(this.ny).fill(1);
  }
  get rho_() { return STOFF[this.stoff].rho; }
  // Så mange steg skal til for at strømmen går i ekte tid
  stegPer(dt) { return this.fart * dt / (UL * this.dx); }
  // Legg tingene inn i rutenettet. T: [{ flate (verdenskoordinater), nr, vx, vy, om, x, y }], nr > 0
  sett(T) {
    const { nx, ny, fast, dx, x0, y0, vx, vy } = this, for_ = this._for ||= new Int16Array(this.N); for_.set(fast); fast.fill(0); const sk = UL / this.fart, kl = v => Math.max(-.12, Math.min(.12, v || 0)); /* det som farer raskere enn rutenettet tåler, regnes som litt tregere */ for (const t of T) {
      let b0 = Infinity, b1 = -Infinity; for (const p of t.flate[0]) { if (p[1] < b0) b0 = p[1]; if (p[1] > b1) b1 = p[1]; } const j0 = Math.max(1, Math.ceil((b0 - y0) / dx + .5)), j1 = Math.min(ny - 2, Math.floor((b1 - y0) / dx + .5)); let smal = true;
      for (let j = j0; j <= j1; j++) { const y = y0 + (j - .5) * dx, X = []; for (const r of t.flate) for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; if ((p[1] > y) !== (q[1] > y)) X.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); } X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) { let i0 = Math.ceil((X[k] - x0) / dx + .5), i1 = Math.floor((X[k + 1] - x0) / dx + .5); if (i1 < i0) i0 = i1 = Math.round(((X[k] + X[k + 1]) / 2 - x0) / dx + .5); /* tynne ting får minst én rute */ else smal = false; i0 = Math.max(2, i0); i1 = Math.min(nx - 3, i1); for (let i = i0; i <= i1; i++) { const c = j * nx + i; fast[c] = t.nr; vx[c] = kl(((t.vx || 0) - (t.om || 0) * (y - t.y)) * sk); vy[c] = kl(((t.vy || 0) + (t.om || 0) * (x0 + (i - .5) * dx - t.x)) * sk); } } }
      if (smal || j1 < j0) { const r = t.flate[0]; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / dx * 1.5)); for (let k = 0; k < n; k++) { const a = Math.round((p[0] + (q[0] - p[0]) * k / n - x0) / dx + .5), b = Math.round((p[1] + (q[1] - p[1]) * k / n - y0) / dx + .5); if (a > 1 && a < nx - 2 && b > 0 && b < ny - 1) { const c = b * nx + a; fast[c] = t.nr; vx[c] = kl(t.vx * sk); vy[c] = kl(t.vy * sk); } } } }
    }
    // Der noe nettopp har flyttet seg bort, fylles det med strøm som passer til naboene
    for (let c = nx; c < this.N - nx; c++) if (for_[c] && !fast[c]) { let r = 0, u = 0, v = 0, n = 0; for (let i = 1; i < 5; i++) { const q = c + CX[i] + CY[i] * nx; if (!for_[q] && !fast[q]) { r += this.rho[q]; u += this.ux[q]; v += this.uy[q]; n++; } } if (n) { r /= n; u /= n; v /= n; } else r = 1; const uu = 1.5 * (u * u + v * v); for (let i = 0; i < 9; i++) { const w = i ? (i < 5 ? W1 : W2) : W0, cu = 3 * (CX[i] * u + CY[i] * v); this.f[i][c] = w * r * (1 + cu + cu * cu / 2 - uu); } this.rho[c] = r; this.ux[c] = u; this.uy[c] = v; }
  }
  // Ett steg: kollisjon og flytting i samme sveip. Summerer kreftene på hver ting når tell er satt.
  steg(tell = false) {
    const { nx, ny, fast, ux, uy, rho, vx, vy, bakke } = this, [f0, f1, f2, f3, f4, f5, f6, f7, f8] = this.f, [g0, g1, g2, g3, g4, g5, g6, g7, g8] = this.g, wp0 = this.wp, lam = this.lam, K = this.K ||= [], cs = .14 * .14 * 18 * Math.SQRT2, Q1 = 2 * W1, Q2 = 2 * W2; // Q: trykket når alt er i ro. Det trekkes fra, ellers blir noe som ligger på gulvet, klemt ned av lufta over
    for (let j = 1; j < ny - 1; j++) for (let i = 1, c = j * nx + 1; i < nx - 1; i++, c++) {
      if (fast[c]) continue; // hent det som kommer inn fra naboene. Kommer det fra noe fast, spretter det tilbake
      const a = c - 1, b = c - nx, d = c + 1, e = c + nx, q5 = b - 1, q6 = b + 1, q7 = e + 1, q8 = e - 1; let h0 = f0[c], h1 = f1[a], h2 = f2[b], h3 = f3[d], h4 = f4[e], h5 = f5[q5], h6 = f6[q6], h7 = f7[q7], h8 = f8[q8];
      if (fast[a] | fast[b] | fast[d] | fast[e] | fast[q5] | fast[q6] | fast[q7] | fast[q8]) {
        const r = rho[c]; if (fast[a]) { const o = f3[c]; h1 = o + 6 * W1 * r * vx[a]; if (tell) K.push(fast[a], i - .5, j, -(o + h1 - Q1), 0); } if (fast[d]) { const o = f1[c]; h3 = o - 6 * W1 * r * vx[d]; if (tell) K.push(fast[d], i + .5, j, o + h3 - Q1, 0); } if (fast[b]) { const o = f4[c]; h2 = o + 6 * W1 * r * vy[b]; if (tell) K.push(fast[b], i, j - .5, 0, -(o + h2 - Q1)); } if (fast[e]) { const o = f2[c]; h4 = o - 6 * W1 * r * vy[e]; if (tell) K.push(fast[e], i, j + .5, 0, o + h4 - Q1); }
        if (fast[q5]) { const o = f7[c]; h5 = o + 6 * W2 * r * (vx[q5] + vy[q5]); if (tell) K.push(fast[q5], i - .5, j - .5, -(o + h5 - Q2), -(o + h5 - Q2)); } if (fast[q6]) { const o = f8[c]; h6 = o + 6 * W2 * r * (vy[q6] - vx[q6]); if (tell) K.push(fast[q6], i + .5, j - .5, o + h6 - Q2, -(o + h6 - Q2)); } if (fast[q7]) { const o = f5[c]; h7 = o - 6 * W2 * r * (vx[q7] + vy[q7]); if (tell) K.push(fast[q7], i + .5, j + .5, o + h7 - Q2, o + h7 - Q2); } if (fast[q8]) { const o = f6[c]; h8 = o - 6 * W2 * r * (vy[q8] - vx[q8]); if (tell) K.push(fast[q8], i - .5, j + .5, -(o + h8 - Q2), o + h8 - Q2); }
      }
      let r = h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8, u = (h1 - h3 + h5 - h6 - h7 + h8) / r, v = (h2 - h4 + h5 + h6 - h7 - h8) / r; const m = u * u + v * v; if (m > .09) { const s = .3 / Math.sqrt(m); u *= s; v *= s; } rho[c] = r; ux[c] = u; uy[c] = v;
      const uu = 1 - 1.5 * (u * u + v * v), r1 = W1 * r, r2 = W2 * r, u3 = 3 * u, v3 = 3 * v, p = u3 + v3, q = v3 - u3, e0 = W0 * r * uu, a1 = r1 * (uu + .5 * u3 * u3), a2 = r1 * (uu + .5 * v3 * v3), a5 = r2 * (uu + .5 * p * p), a6 = r2 * (uu + .5 * q * q), b1 = r1 * u3, b2 = r1 * v3, b5 = r2 * p, b6 = r2 * q;
      // Små virvler rutenettet ikke ser, gjør strømmen seigere der den skjærer hardt (Smagorinsky)
      const wpl = i < 9 ? wp0 + (.85 - wp0) * (9 - i) / 9 : i > nx - 20 ? wp0 + (.9 - wp0) * (i - nx + 20) / 20 : wp0, n1 = h1 - a1 - b1, n3 = h3 - a1 + b1, n2 = h2 - a2 - b2, n4 = h4 - a2 + b2, n5 = h5 - a5 - b5, n7 = h7 - a5 + b5, n6 = h6 - a6 - b6, n8 = h8 - a6 + b6, sxx = n1 + n3 + n5 + n6 + n7 + n8, syy = n2 + n4 + n5 + n6 + n7 + n8, sxy = n5 - n6 + n7 - n8, t0 = 1 / wpl, wp = 1 / (.5 * (t0 + Math.sqrt(t0 * t0 + cs * Math.sqrt(sxx * sxx + syy * syy + 2 * sxy * sxy) / r))), wm = 1 / (lam / (1 / wp - .5) + .5);
      g0[c] = h0 - wp * (h0 - e0); let s = .5 * wp * (h1 + h3 - 2 * a1), k = .5 * wm * (h1 - h3 - 2 * b1); g1[c] = h1 - s - k; g3[c] = h3 - s + k; s = .5 * wp * (h2 + h4 - 2 * a2); k = .5 * wm * (h2 - h4 - 2 * b2); g2[c] = h2 - s - k; g4[c] = h4 - s + k; s = .5 * wp * (h5 + h7 - 2 * a5); k = .5 * wm * (h5 - h7 - 2 * b5); g5[c] = h5 - s - k; g7[c] = h7 - s + k; s = .5 * wp * (h6 + h8 - 2 * a6); k = .5 * wm * (h6 - h8 - 2 * b6); g6[c] = h6 - s - k; g8[c] = h8 - s + k;
    }
    // Kantene: inn fra venstre med full fart, fritt ut til høyre, glatt tak, og bakke som spretter tilbake (eller glatt)
    const G = this.g, uro = UL * .006 * (Math.sin(this.n * .021) + Math.sin(this.n * .0537 + 1)), w = [W0, W1, W1, W1, W1, W2, W2, W2, W2]; for (let j = 0; j < ny; j++) { const c = j * nx, d = c + nx - 1, ri = j && j < ny - 1 ? (this.ri[j] += (rho[c + 1] - this.ri[j]) * .02) : 1, ue = j && j < ny - 1 ? ux[d - 1] : UL, ve = j && j < ny - 1 ? uy[d - 1] : 0; for (let i = 0; i < 9; i++) { const cu = 3 * (CX[i] * UL + CY[i] * uro), cv = 3 * (CX[i] * ue + CY[i] * ve); G[i][c] = w[i] * ri * (1 + cu + cu * cu / 2 - 1.5 * (UL * UL + uro * uro)); G[i][d] = w[i] * (1 + cv + cv * cv / 2 - 1.5 * (ue * ue + ve * ve)); } } // farten er gitt inn, trykket er gitt ut, så lydbølger slipper ut
    for (let i = 1; i < nx - 1; i++) { const t = (ny - 1) * nx + i, u = t - nx; g4[t] = g2[u]; g7[t] = g6[u]; g8[t] = g5[u]; const s = i, o = s + nx; g2[s] = g4[o]; if (bakke) { g5[s] = i + 1 < nx - 1 ? g7[o + 1] : g7[o]; g6[s] = i > 1 ? g8[o - 1] : g8[o]; } else { g5[s] = g8[o]; g6[s] = g7[o]; } }
    [this.f, this.g] = [this.g, this.f]; this.n++;
  }
  // Kreftene fra de siste stegene i snitt, i newton per meter dybde: Map nr → { fx, fy, pkt: [[x, y, fx, fy] …] } der trykket som er likt på alle sider, går ut
  krefter(steg = 1) {
    const K = this.K || [], sk = this.rho_ * this.dx * (this.fart / UL) ** 2 / steg, ut = new Map(); for (let k = 0; k < K.length; k += 5) { const e = ut.get(K[k]) || ut.set(K[k], { fx: 0, fy: 0, celle: new Map() }).get(K[k]), x = K[k + 1], y = K[k + 2], n = ((x / 3) | 0) + ((y / 3) | 0) * 1000, c = e.celle.get(n) || e.celle.set(n, [0, 0, 0, 0, 0]).get(n), fx = K[k + 3] * sk, fy = K[k + 4] * sk; e.fx += fx; e.fy += fy; c[0] += x; c[1] += y; c[2] += fx; c[3] += fy; c[4]++; }
    for (const e of ut.values()) { e.pkt = [...e.celle.values()].map(c => [this.x0 + (c[0] / c[4] - .5) * this.dx, this.y0 + (c[1] / c[4] - .5) * this.dx, c[2], c[3]]); delete e.celle; } K.length = 0; return ut;
  }
  // Farten i et punkt, i andel av vinden
  strom(x, y) { const i = (x - this.x0) / this.dx + .5, j = (y - this.y0) / this.dx + .5, a = Math.floor(i), b = Math.floor(j); if (a < 0 || b < 0 || a >= this.nx - 1 || b >= this.ny - 1) return null; const s = i - a, t = j - b, c = b * this.nx + a, n = this.nx, m = A => ((A[c] * (1 - s) + A[c + 1] * s) * (1 - t) + (A[c + n] * (1 - s) + A[c + n + 1] * s) * t) / UL; return this.fast[c] && this.fast[c + 1] && this.fast[c + n] ? null : [m(this.ux), m(this.uy)]; }
}

// Vinden i en verden: holder rutenettet oppdatert med det som står der, og gir hver ting kreftene sine
export class Blaas {
  constructor(w, { stoff = 'luft', fart = 10, nx = 150 } = {}) {
    const B = w.bredde, topp = Math.max(...w.ting.filter(t => t.type === 'fast' && t.flate).map(t => w.verdensflate(t)).filter(f => { const x = f[0].map(p => p[0]); return Math.max(...x) - Math.min(...x) > 1.2 * B; }).map(f => Math.max(...f[0].map(p => p[1]))), -Infinity), D = w.ting.filter(t => t.dyn).map(t => t.y), y0 = w.hav ? w.hav.y : Number.isFinite(topp) ? topp : (D.length ? (Math.min(...D) + Math.max(...D)) / 2 : 0) - .42 * B; this.w = w; this.v = new Vind([-.8 * B, y0, .8 * B, y0 + .84 * B], { nx, stoff, fart, bakke: !!w.hav || Number.isFinite(topp) }); this.topp = y0 + .84 * B; /* vannflata: det som er lettere enn vann, stiger hit */ this.stoff = stoff; this.fart = fart; this.sum = { fx: 0, fy: 0 }; this.tid = 0;
    // Røyken kommer inn i jevne striper fra venstre
    const v = this.v, n = 17; this.kilder = Array.from({ length: n }, (_, i) => ({ y: v.y0 + (v.ny - 2) * v.dx * (i + .6) / n, p: [] })); for (const k of this.kilder) for (let x = v.x0 + v.dx * 2; x < v.x0 + (v.nx - 4) * v.dx; x += v.dx * .7) k.p.push([x, k.y, 0]);
  }
  steg(dt) {
    const { w, v } = this, T = []; this.tid += dt; let nr = 0; const hvem = []; for (const t of w.ting) { if (!t.flate || t.type === 'presse') continue; const f = w.verdensflate(t), lv = t.dyn ? t.pb.getLinearVelocity() : null; hvem[++nr] = t; T.push({ flate: f, nr, x: t.x, y: t.y, vx: lv ? lv.x / w.S : 0, vy: lv ? lv.y / w.S : 0, om: lv ? t.pb.getAngularVelocity() : 0 }); }
    v.sett(T); const onsket = v.stegPer(dt), n = this.n = Math.max(2, Math.min(7, Math.round(onsket))); this.treg = onsket / n; for (let i = 0; i < n; i++) v.steg(true); const K = v.krefter(n); if ([...K.values()].some(e => !Number.isFinite(e.fx + e.fy))) { const ny = new Blaas(w, this); this.v = ny.v; this.kilder = ny.kilder; this.tid = 0; for (const t of w.ting) t._vind = t._vf = null; return; } // skulle strømmen gå av skaftet, begynner den på nytt
    const ramp = Math.min(1, this.tid / 1.2) ** 2; let fx = 0, fy = 0;
    for (const t of w.ting) t._vind = null; for (const [k, e] of K) { const t = hvem[k]; if (!t?.dyn) continue; const d = (t.t || w.t) * ramp, g = t._vf || (t._vf = { fx: 0, fy: 0, m: 0 }); let m = 0; for (const p of e.pkt) m += (p[0] - t.x) * p[3] - (p[1] - t.y) * p[2]; g.sx = (g.sx ?? 0) + (e.fx * d - (g.sx ?? 0)) * .03; g.sy = (g.sy ?? 0) + (e.fy * d - (g.sy ?? 0)) * .03; /* rolige tall til å lese av */ const a = .35; g.fx += (e.fx * d - g.fx) * a; g.fy += (e.fy * d - g.fy) * a; g.m += (m * d - g.m) * a; t._vind = { fx: g.fx, fy: g.fy, m: g.m, pkt: e.pkt.map(p => [p[0], p[1], p[2] * d, p[3] * d]) }; if (t.type === 'del') { fx += g.fx; fy += g.fy; } }
    if (v.stoff === 'vann') for (const t of w.ting) if (t.dyn && t.flate) (t._vind ||= { fx: 0, fy: 0, m: 0, pkt: [] }).opp = 1000 * (w.g || 0) * (t.areal || Math.PI * (t.str || 0) ** 2) * (t.t || w.t); // Rutenettet regner det som farer fort, som litt tregere enn det er. Resten av motstanden legges til her: ½·ρ·c·b·(v² − v²ruter)
    const tak = .12 * v.fart / UL; for (const t of w.ting) if (t.dyn && t.flate) { const lv = t.pb.getLinearVelocity(), fart = Math.hypot(lv.x, lv.y) / w.S, ut = fart - tak; if (ut <= 0) continue; const inne = Math.max(0, Math.min(1, (this.topp - t.y) / (.03 * w.bredde) + .5)), A = t.areal || Math.PI * (t.str || 0) ** 2, k = .6 * v.rho_ * Math.sqrt(A) * (t.t || w.t) * inne * (fart * fart - tak * tak) / fart * dt / (t.kg || 1), q = 1 / (1 + k); t.pb.setLinearVelocity({ x: lv.x * q, y: lv.y * q }); t.pb.setAngularVelocity(t.pb.getAngularVelocity() * q); }
    this.sum.fx += (fx - this.sum.fx) * .06; this.sum.fy += (fy - this.sum.fy) * .06; this._rok(n);
  }
  // Hver kilde slipper et punkt per bilde. Linja gjennom punktene er stripa du ser. Der strømmen drar punktene fra hverandre,
  // settes det nye imellom, og der de klumper seg, blir noen borte. Da er stripa like glatt inne i virvlene.
  _rok(n) {
    const { v } = this, h = UL * v.dx * n, x1 = v.x0 + (v.nx - 3) * v.dx, lang = v.dx * .9, kort = v.dx * .22, brudd = v.dx * 9; for (const k of this.kilder) {
      const ny = [[v.x0 + v.dx * 1.5, k.y, 0]]; for (const p of k.p) { if (!p) { ny.push(null); continue; } const a = v.strom(p[0], p[1]); if (!a) { if (++p[2] > 2) { ny.push(null); continue; } } else { const b = v.strom(p[0] + a[0] * h / 2, p[1] + a[1] * h / 2) || a; p[0] += b[0] * h; p[1] += b[1] * h; p[2] = 0; } if (p[0] > x1) { ny.push(null); continue; } ny.push(p); }
      const ut = []; let f = null; for (const p of ny) { if (!p) { if (ut.length && ut[ut.length - 1]) ut.push(null); f = null; continue; } if (f) { const d = Math.hypot(p[0] - f[0], p[1] - f[1]); if (d > brudd) ut.push(null); else if (d > lang) ut.push([(p[0] + f[0]) / 2, (p[1] + f[1]) / 2, 0]); else if (d < kort && ut.length > 2) continue; } ut.push(p); f = p; if (ut.length > 760) break; } k.p = ut;
    }
  }
}
