// Metall, atom for atom, i ett lag. Bare regning, ingen skjerm: atomvis.js tegner det.
// Hvert atom trekker på naboene sine, og skyver dem fra seg når de kommer for nær. Ingenting annet er lagt inn: korn, dislokasjoner, smelting, flyting og brudd kommer av seg selv.
// Enheter: lengden er avstanden mellom to atomer i ro, massen er ett atom, og energien er styrken i én binding.
const klem = (v, a, b) => (v < a ? a : v > b ? b : v), ROT = Math.sqrt(3) / 2, SKINN = .36, K = 60;
const terning = f => { let s = f >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// To metaller. Den eneste forskjellen er hvor langt bindingene rekker: V = 4((s/r)^2p − (s/r)^p). p = 4 rekker langt og gir et seigt metall, p = 6 (Lennard-Jones) slipper fort og gir et sprøtt.
// s er valgt slik at naboavstanden i et krystall uten last er 1 (gittersum, se test/atom.mjs). smelt er temperaturen der en fri stav smelter, rom er «romtemperatur»
export const METALL = {
  seigt: { navn: 'Seigt', p: 4, s: 1 / 1.1672, rekke: 2.5, dt: .0095, smelt: .28, rom: .05 },
  sprott: { navn: 'Sprøtt', p: 6, s: 1 / 1.1154, rekke: 2.5, dt: .0085, smelt: .385, rom: .05 } };
export const STOR = 1.05, BIND = 2.5; // de fremmede atomene er litt større, og holder 2,5 ganger så hardt i metallet rundt

export class Atomer {
  constructor({ maks = 5000, fro = 1, metall = 'seigt' } = {}) {
    const F = () => new Float64Array(maks), f = () => new Float32Array(maks), M = METALL[metall] || METALL.seigt; Object.assign(this, { metall, M, maks, n: 0, r: terning(fro), x: F(), y: F(), u: F(), v: F(), ax: F(), ay: F(), x0: F(), y0: F(), T: f(), type: new Uint8Array(maks), grep: new Uint8Array(maks), nb: new Uint8Array(maks), re: f(), im: f(), xx: f(), yy: f(), xy: f(), Ts: f(), L: new Int32Array(maks * 16), Lp: new Int32Array(maks + 1), hale: new Int32Array(maks), tid: 0, tikk: 0, T0: M.rom, g: .1, form: null, bord: null, tyngde: 0, slag: null, trekk: null, bygget: false });
    const rc = M.rekke, p = M.p; this.par = [0, 1, 2].map(k => { const s = M.s * [1, (1 + STOR) / 2, STOR][k], e = 4 * p * (k === 1 ? BIND : 1), q = rc ** -p; return { s2: s * s, R2: s * s * rc * rc, e, c: e * (2 * q * q - q) / (rc * rc * s * s) }; }); this.R = Math.sqrt(this.par[2].R2) + SKINN;
  }
  legg(x, y, type = 0) { const i = this.n; if (i >= this.maks) return -1; for (const k of ['u', 'v', 'grep', 're', 'im', 'xx', 'yy', 'xy']) this[k][i] = 0; this.x[i] = x; this.y[i] = y; this.type[i] = type; this.T[i] = this.Ts[i] = this.T0; this.nb[i] = 6; this.n++; this.bygget = false; return i; }
  // Tar bort alle atomer der hvis(i) er sann
  fjern(hvis) { let j = 0; const L = ['x', 'y', 'u', 'v', 'T', 'type', 'grep', 'nb', 're', 'im', 'xx', 'yy', 'xy', 'Ts'].map(k => this[k]), n = this.n; for (let i = 0; i < n; i++) { if (hvis(i)) continue; if (i !== j) for (const a of L) a[j] = a[i]; j++; } this.n = j; if (j !== n) { this.bygget = false; this.startet = false; } return n - j; }
  normal() { return Math.sqrt(-2 * Math.log(this.r() + 1e-12)) * Math.cos(6.283185307 * this.r()); }
  varm(T) { const s = Math.sqrt(T); for (let i = 0; i < this.n; i++) { this.u[i] = s * this.normal(); this.v[i] = s * this.normal(); this.T[i] = T; } }
  // Et feilfritt krystall fra (x0, y0) til (x1, y1), eventuelt på skrå
  krystall(x0, y0, x1, y1, vinkel = 0) { const c = Math.cos(vinkel), s = Math.sin(vinkel), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, m = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2) + 2; for (let j = -m * 2; j <= m * 2; j++) for (let i = -m; i <= m; i++) { const a = i + (j & 1 ? .5 : 0), b = j * ROT, x = mx + a * c - b * s, y = my + a * s + b * c; if (x >= x0 && x <= x1 && y >= y0 && y <= y1) this.legg(x, y); } }
  // Ei form full av smelte. andel er hvor mange av atomene som er fremmede
  smelte(W, H, andel = 0) { this.n = 0; const n = Math.min(this.maks, Math.round(W * H / ROT * .955)), c = Math.sqrt(W * H / n); for (let y = c / 2; y < H; y += c) for (let x = c / 2; x < W; x += c) if (this.n < n) this.legg(x + (this.r() - .5) * .2, y + (this.r() - .5) * .2, this.r() < andel ? 1 : 0); this.omsmelt(W, H); }
  // Alt smelter i forma: varmt nok til at det glemmer hvordan det lå
  omsmelt(W, H) { this.trekk = this.slag = this.bord = null; this.grep.fill(0); this.form = [0, 0, W, H]; const n = this.n; for (let i = 0; i < n; i++) { this.x[i] = klem(this.x[i], .3, W - .3); this.y[i] = klem(this.y[i], .3, H - .3); } this.bygget = false; this.startet = false; this.T0 = this.M.smelt * 7; this.g = 2; this.varm(this.M.smelt * 7); }
  // ---------- naboene ----------
  bygg() {
    const { n, x, y, L, Lp, R } = this, R2 = R * R; let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9; for (let i = 0; i < n; i++) { if (x[i] < ax) ax = x[i]; if (x[i] > bx) bx = x[i]; if (y[i] < ay) ay = y[i]; if (y[i] > by) by = y[i]; } const nx = klem(Math.floor((bx - ax) / R) + 1, 1, 300), ny = klem(Math.floor((by - ay) / R) + 1, 1, 300), hode = this._h?.length >= nx * ny ? this._h : (this._h = new Int32Array(nx * ny)), neste = this._n ||= new Int32Array(this.maks), hvor = this._c ||= new Int32Array(this.maks); hode.fill(-1); for (let i = n - 1; i >= 0; i--) { const c = Math.min(ny - 1, (y[i] - ay) / R | 0) * nx + Math.min(nx - 1, (x[i] - ax) / R | 0); hvor[i] = c; neste[i] = hode[c]; hode[c] = i; }
    let p = 0; const tak = L.length - 80; for (let i = 0; i < n; i++) { Lp[i] = p; const a = hvor[i] % nx, b = hvor[i] / nx | 0, xi = x[i], yi = y[i]; for (let q = b > 0 ? b - 1 : 0; q <= b + 1 && q < ny; q++) for (let k = a > 0 ? a - 1 : 0; k <= a + 1 && k < nx; k++) for (let j = hode[q * nx + k]; j >= 0; j = neste[j]) { if (j <= i) continue; const dx = x[j] - xi, dy = y[j] - yi; if (dx * dx + dy * dy < R2 && p < tak) L[p++] = j; } this.x0[i] = xi; this.y0[i] = yi; } Lp[n] = p; this.bygget = true;
  }
  _maaBygge() { if (!this.bygget) return true; const { n, x, y, x0, y0 } = this, m = (SKINN / 2) ** 2; for (let i = 0; i < n; i++) { const a = x[i] - x0[i], b = y[i] - y0[i]; if (a * a + b * b > m) return true; } return false; }
  krefter() {
    if (this._maaBygge()) this.bygg(); const { n, x, y, ax, ay, L, Lp, type, par } = this, seig = this.M.p === 4; ax.fill(0, 0, n); ay.fill(0, 0, n);
    for (let i = 0; i < n; i++) { const xi = x[i], yi = y[i], ti = type[i]; let fx = 0, fy = 0; for (let k = Lp[i], e = Lp[i + 1]; k < e; k++) { const j = L[k], dx = x[j] - xi, dy = y[j] - yi, r2 = dx * dx + dy * dy, P = par[ti + type[j]]; if (r2 >= P.R2) continue; const q = P.s2 / r2, z = seig ? q * q : q * q * q, f = P.c - P.e * (2 * z * z - z) / r2, a = f * dx, b = f * dy; fx += a; fy += b; ax[j] -= a; ay[j] -= b; } ax[i] += fx; ay[i] += fy; }
    this._ytre();
  }
  // Støpeform, ambolt og hammer. Alle bare skyver. Hammeren er en rund stang på tvers: { x, y, b (halve bredden), r }
  _ytre() {
    const { n, x, y, ax, ay, form: V, bord, tyngde: g, slag: S } = this; if (V) for (let i = 0; i < n; i++) { if (x[i] < V[0]) ax[i] += K * (V[0] - x[i]); else if (x[i] > V[2]) ax[i] -= K * (x[i] - V[2]); if (y[i] < V[1]) ay[i] += K * (V[1] - y[i]); else if (y[i] > V[3]) ay[i] -= K * (y[i] - V[3]); }
    if (bord !== null) for (let i = 0; i < n; i++) { if (y[i] < bord) ay[i] += K * (bord - y[i]); ay[i] -= g; }
    if (S) { let F = 0; const R2 = S.r * S.r; for (let i = 0; i < n; i++) { const dx = x[i] - klem(x[i], S.x - S.b, S.x + S.b), dy = y[i] - S.y, d2 = dx * dx + dy * dy; if (d2 >= R2) continue; const d = Math.sqrt(d2) || 1e-6, f = K * (S.r - d) / d; ax[i] += f * dx; ay[i] += f * dy; F -= f * dy; } S.F = F; }
  }
  // ---------- tida ----------
  steg(m = 1) {
    const { n, x, y, u, v, ax, ay, grep } = this, d = this.M.dt, h = d / 2; if (!this.startet) { this.krefter(); this.startet = true; }
    for (let k = 0; k < m; k++) {
      const G = this.trekk, S = this.slag; if (S) S.y += S.v * d; for (let i = 0; i < n; i++) { if (grep[i]) { u[i] = G ? (grep[i] === 1 ? -G.v : G.v) : 0; v[i] = 0; x[i] += u[i] * d; continue; } u[i] += ax[i] * h; v[i] += ay[i] * h; x[i] += u[i] * d; y[i] += v[i] * d; }
      this.krefter(); for (let i = 0; i < n; i++) if (!grep[i]) { u[i] += ax[i] * h; v[i] += ay[i] * h; } this.tid += d; if (G) { G.l += 2 * G.v * d; let a = 0; for (let i = 0; i < n; i++) if (grep[i] === 1) a += ax[i]; else if (grep[i] === 2) a -= ax[i]; G.sum += a / 2; G.antall++; }
      if (++this.tikk % 5 === 0) this._termostat(5 * d); }
  }
  // Varmen går ut i lufta eller i vannet: litt motstand, og litt tilfeldig dytting tilbake. Når staven dras, regnes farten fra det som følger med i draget
  _termostat(d) { const { n, x, u, v, grep, T, T0, g, trekk: G } = this, c = Math.exp(-g * d), s = Math.sqrt(T0 * (1 - c * c)), vi = G ? G.v / G.halv : 0; for (let i = 0; i < n; i++) { if (grep[i]) continue; const m = G ? klem((x[i] - G.x0) * vi, -G.v, G.v) : 0, a = u[i] - m; T[i] += ((a * a + v[i] * v[i]) / 2 - T[i]) * .06; u[i] = m + a * c + s * this.normal(); v[i] = v[i] * c + s * this.normal(); } }
  // En flamme varmer det som er nær, mot temperaturen Tm. d er tida den har virket
  flamme(X, Y, R, Tm, d) { const { n, x, y, u, v, grep } = this, c = 1 - Math.exp(-d); for (let i = 0; i < n; i++) { const r2 = ((x[i] - X) ** 2 + (y[i] - Y) ** 2) / (R * R); if (r2 > 1 || grep[i]) continue; const q = 1 - c * (1 - r2), s = Math.sqrt(Tm * (1 - q * q)); u[i] = u[i] * q + s * this.normal(); v[i] = v[i] * q + s * this.normal(); } }
  // Bytter ut noen av atomene rundt (X, Y) med fremmede, til andelen der er tak
  krydre(X, Y, R, sjanse, tak = 1 / 3) { const { n, x, y, type } = this, N = []; let f = 0; for (let i = 0; i < n; i++) if ((x[i] - X) ** 2 + (y[i] - Y) ** 2 < R * R) { N.push(i); f += type[i]; } let k = 0; for (const i of N) if (!type[i] && (f + k + 1) / N.length <= tak && this.r() < sjanse) { type[i] = 1; k++; } return k; }
  temp() { let s = 0, m = 0; for (let i = 0; i < this.n; i++) if (!this.grep[i]) { s += this.T[i]; m++; } return m ? s / m : 0; }
  energi() { let E = 0; const { n, x, y, u, v, L, Lp, type, par, M } = this; for (let i = 0; i < n; i++) { E += (u[i] ** 2 + v[i] ** 2) / 2; for (let k = Lp[i]; k < Lp[i + 1]; k++) { const j = L[k], r2 = (x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2, P = par[type[i] + type[j]]; if (r2 >= P.R2) continue; const z = (P.s2 / r2) ** (M.p / 2), q = M.rekke ** -M.p; E += P.e / M.p * (z * z - z - q * q + q) + P.c / 2 * (r2 - P.R2); } } return E; }
  // ---------- å se på ----------
  // For hvert atom: hvor mange naboer (nb), hvilken vei de ligger (re, im: 6 ganger vinkelen), og kreftene (xx, yy, xy). myk er hvor mye av det nye som slipper inn
  se(myk = .3) {
    const { n, x, y, L, Lp, nb, re, im, xx, yy, xy, type, par } = this, seig = this.M.p === 4, F = this._f ||= Array.from({ length: 6 }, () => new Float64Array(this.maks)), [C, S, A, B, D, Q] = F, T = this.T; for (const a of F) a.fill(0, 0, n); nb.fill(0, 0, n); const N2 = 1.42 ** 2;
    for (let i = 0; i < n; i++) for (let k = Lp[i]; k < Lp[i + 1]; k++) { const j = L[k], dx = x[j] - x[i], dy = y[j] - y[i], r2 = dx * dx + dy * dy, P = par[type[i] + type[j]]; if (r2 >= P.R2) continue; if (r2 < N2) { nb[i]++; nb[j]++; Q[i] += T[j]; Q[j] += T[i]; const c = (dx * dx - dy * dy) / r2, s = 2 * dx * dy / r2, c3 = c * (4 * c * c - 3), s3 = s * (3 - 4 * s * s); C[i] += c3; C[j] += c3; S[i] += s3; S[j] += s3; } const q = P.s2 / r2, z = seig ? q * q : q * q * q, f = P.c - P.e * (2 * z * z - z) / r2, a = f * dx * dx, b = f * dy * dy, d = f * dx * dy; A[i] += a; A[j] += a; B[i] += b; B[j] += b; D[i] += d; D[j] += d; }
    const V = 2 * ROT, w = myk * .45; for (let i = 0; i < n; i++) { const m = Math.max(1, nb[i]); this.Ts[i] += ((Q[i] + T[i]) / (nb[i] + 1) - this.Ts[i]) * .5; re[i] += (C[i] / m - re[i]) * myk; im[i] += (S[i] / m - im[i]) * myk; xx[i] += (A[i] / V - xx[i]) * w; yy[i] += (B[i] / V - yy[i]) * w; xy[i] += (D[i] / V - xy[i]) * w; }
  }
  // Kreftene jevnet ut over naboene, så varmeskjelvingen forsvinner og bare det staven bærer, står igjen. Gir forskjellen mellom strekk og trykk i hvert atom
  spenning(runder = 3) {
    const { n, x, y, L, Lp } = this, F = this._j ||= Array.from({ length: 7 }, () => new Float32Array(this.maks)), ut = F[6], N2 = 1.42 ** 2; let A = [F[0], F[1], F[2]], B = [F[3], F[4], F[5]]; A[0].set(this.xx.subarray(0, n)); A[1].set(this.yy.subarray(0, n)); A[2].set(this.xy.subarray(0, n)); const m = this._m ||= new Uint8Array(this.maks);
    for (let q = 0; q < runder; q++) { for (let k = 0; k < 3; k++) B[k].set(A[k].subarray(0, n)); m.fill(1, 0, n); const [a0, a1, a2] = A, [b0, b1, b2] = B; for (let i = 0; i < n; i++) for (let k = Lp[i]; k < Lp[i + 1]; k++) { const j = L[k], dx = x[j] - x[i], dy = y[j] - y[i]; if (dx * dx + dy * dy >= N2) continue; b0[i] += a0[j]; b1[i] += a1[j]; b2[i] += a2[j]; b0[j] += a0[i]; b1[j] += a1[i]; b2[j] += a2[i]; m[i]++; m[j]++; } for (let i = 0; i < n; i++) { b0[i] /= m[i]; b1[i] /= m[i]; b2[i] /= m[i]; } [A, B] = [B, A]; }
    for (let i = 0; i < n; i++) ut[i] = Math.hypot(A[0][i] - A[1][i], 2 * A[2][i]); return ut;
  }
  // Hvor mange atomer inne i metallet som ikke har seks naboer. Overflaten telles ikke
  feil() { let k = 0; for (let i = 0; i < this.n; i++) if (this.nb[i] === 5 || this.nb[i] === 7) k++; return k; }
  // Tykkelsen langs staven, i R biter mellom a og b
  tykkelse(a, b, R = 24) { const S = new Float64Array(R), l = (b - a) / R; for (let i = 0; i < this.n; i++) { const k = Math.floor((this.x[i] - a) / l); if (k >= 0 && k < R) S[k] += ROT / l; } return S; }
  // ---------- strekkprøven ----------
  dra(v = .28, tak = 4.5) {
    const { n, x, grep, u } = this, X = Array.from(x.subarray(0, n)).sort((p, q) => p - q), a = X[Math.floor(n * .003)], b = X[Math.floor(n * .997)], S = this.tykkelse(a + tak, b - tak), G = this.trekk = { v, l: 0, L: b - a - 2 * tak, a: a + tak, b: b - tak, sum: 0, antall: 0, x0: (a + b) / 2, halv: (b - a) / 2 - tak, tyk: S.reduce((p, q) => p + q, 0) / S.length }; for (let i = 0; i < n; i++) { grep[i] = x[i] < a + tak ? 1 : x[i] > b - tak ? 2 : 0; if (!grep[i]) u[i] += klem((x[i] - G.x0) / G.halv, -1, 1) * v; } this.form = this.bord = this.slag = null; return G;
  }
  // Hvor langt den er strukket, og snittet av kraften siden sist delt på tykkelsen den hadde
  les() { const G = this.trekk; if (!G?.antall) return null; const f = G.sum / G.antall; G.sum = G.antall = 0; return { toy: G.l / G.L, sp: f / G.tyk }; }
}
