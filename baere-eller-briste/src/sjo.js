// Sjøen: vann som ligger stille eller går i bølger, og trykker på alt som er i det. Trykket er ρ·g·dybde, og summen rundt
// skroget er oppdriften. Et skrog som er tett, holder vannet ute. Går ripa under eller slår du hull i bunnen, renner det inn
// så fort som åpningen slipper det (Torricelli), og vannet inni legger seg vannrett og drar skipet videre over.
import * as G from './geom.js';
const RHO = 1000;

export class Sjo {
  constructor(w, { y, hoyde = 0, lengde = w.bredde * .7 }) {
    const B = w.bredde; Object.assign(this, { w, y, hoyde, lengde, tid: 0, drypp: [] }); this.om = Math.sqrt(2 * Math.PI * (w.g || 9.81) / lengde); this.kb = 2 * Math.PI / lengde;
    const topp = Math.max(-Infinity, ...w.ting.filter(t => t.type === 'fast' && t.flate).map(t => w.verdensflate(t)[0]).filter(r => { const x = r.map(p => p[0]); return Math.max(...x) - Math.min(...x) > 1.2 * B && Math.max(...r.map(p => p[1])) < y; }).map(r => Math.max(...r.map(p => p[1]))));
    this.harBunn = Number.isFinite(topp); this.bunn = this.harBunn ? topp : y - .5 * B; this.dx = B / (w.lett ? 100 : 200); this.x0 = -.9 * B; this.y0 = Math.max(this.bunn - 2 * this.dx, y - .6 * B); this.nx = Math.round(1.8 * B / this.dx); this.ny = Math.ceil((y + .6 * hoyde + .06 * B - this.y0) / this.dx) + 2; this.M = 180; this.dk = this.nx * this.dx / (this.M - 1); this.kr = new Float32Array(this.M); this.krv = new Float32Array(this.M); this.hand = null; const N = this.N = this.nx * this.ny;
    this.lab = new Int16Array(N); this.gml = new Int16Array(N); this.d = new Float32Array(N); this.ko = new Int32Array(N); this.rom = [];
  }
  // Hvor høyt vannet står akkurat her og nå
  hoydeVed(x) { const u = (x - this.x0) / this.dk, i = u | 0; return this.y + .5 * this.hoyde * this._opp() * Math.sin(this.kb * x - this.om * this.tid) + (u > 0 && i < this.M - 1 ? this.kr[i] + (this.kr[i + 1] - this.kr[i]) * (u - i) : 0); }
  // Krusningene som tingene og hånda di lager: en bølge på en streng, som dør ut etter noen sekunder
  _krus(dt) {
    const { kr, krv, M, dk, w, x0 } = this, B = w.bredde, c = Math.sqrt((w.g || 9.81) * .13 * B), n = Math.max(1, Math.ceil(c * dt / dk / .7)), h = dt / n, a = c * c / dk / dk, maks = .07 * B; let liv = 0;
    if (this.hand) { const q = this.hand, r = .035 * B, m = Math.max(-maks, Math.min(maks, q.y - this.y)); for (let i = 1; i < M - 1; i++) { const u = Math.exp(-(((x0 + i * dk - q.x) / r) ** 2)) * .4; if (u > .004) { const d = (m - kr[i]) * u; kr[i] += d; krv[i] += d / dt * .35; } } }
    for (let s = 0; s < n; s++) { for (let i = 1; i < M - 1; i++) krv[i] += a * (kr[i + 1] - 2 * kr[i] + kr[i - 1]) * h; for (let i = 1; i < M - 1; i++) kr[i] += krv[i] * h; }
    for (const [q, f] of [[krv, .16], [kr, .05]]) { let a = q[0]; for (let i = 1; i < M - 1; i++) { const b = q[i]; q[i] += f * (a - 2 * b + q[i + 1]); a = b; } } // de korteste krusningene dør først
    const d1 = Math.exp(-dt * .9), d2 = Math.exp(-dt * .35); for (let i = 0; i < M; i++) { const k = Math.min(1, Math.min(i, M - 1 - i) / 12) * .1 + .9; krv[i] *= d1 * k; kr[i] = Math.max(-maks, Math.min(maks, kr[i] * d2 * k)); liv = Math.max(liv, Math.abs(kr[i])); } this.liv = liv;
  }
  // Noe som går ned i vannflata, løfter vannet på begge sider
  _fortreng(a, b, ned, dt) { const { kr, M, dk, x0 } = this, n = 5, dh = Math.max(-.02, Math.min(.02, ned * dt * (b - a) * .28 / (n * dk) / this.w.bredde)) * this.w.bredde; if (Math.abs(dh) < 1e-6 * this.w.bredde) return; for (const [x, s] of [[a, -1], [b, 1]]) { const i0 = Math.round((x - x0) / dk) + s; for (let k = 0; k < n; k++) { const i = i0 + s * k; if (i > 0 && i < M - 1) kr[i] += dh * (1 - k / n) * .85; } } } // Dobbelt så mye så finere ut, men da dyttet bølgene tilbake i takt, og alt som fløt, begynte å hoppe av seg selv
  _opp() { const s = Math.min(1, this.tid / 2.5); return s * s * (3 - 2 * s); }
  // Farten på vannet i bølgen: det går i ring, og roer seg nedover
  fartVed(x, y) { const a = .5 * this.hoyde * this._opp() * this.om * Math.exp(Math.min(0, y - this.y) * this.kb), f = this.kb * x - this.om * this.tid; return [a * Math.sin(f), -a * Math.cos(f)]; }

  // Tegn tingene inn i rutenettet, og finn ut hvor sjøen når fram. -1, -2 …: tingene, 0: luft, 1: sjø, 2+: rom inni noe
  _kart(T) {
    const { nx, ny, N, dx, x0, y0, d, ko } = this, lab = this.gml; this.gml = this.lab; this.lab = lab; lab.fill(0); const R = 10;
    let nr = 0; const sett = (i, j) => { if (i >= 0 && j >= 0 && i < nx && j < ny) lab[j * nx + i] = nr; };
    for (const f of T) { nr--;
      let b0 = Infinity, b1 = -Infinity; for (const p of f[0]) { if (p[1] < b0) b0 = p[1]; if (p[1] > b1) b1 = p[1]; } if (b0 > y0 + ny * dx) continue;
      const j0 = Math.max(0, Math.ceil((b0 - y0) / dx - .5)), j1 = Math.min(ny - 1, Math.floor((b1 - y0) / dx - .5));
      for (let j = j0; j <= j1; j++) { const y = y0 + (j + .5) * dx, X = []; for (const r of f) for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; if ((p[1] > y) !== (q[1] > y)) X.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); } X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) { const a = Math.max(0, Math.ceil((X[k] - x0) / dx - .5)), b = Math.min(nx - 1, Math.floor((X[k + 1] - x0) / dx - .5)); for (let i = a; i <= b; i++) lab[j * nx + i] = nr; } }
      for (const r of f) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / dx * 2)); for (let k = 0; k < n; k++) { const a = p[0] + (q[0] - p[0]) * k / n, b = p[1] + (q[1] - p[1]) * k / n; sett(Math.floor((a - x0) / dx), Math.floor((b - y0) / dx)); } } // tynne vegger skal også være tette
    }
    // Avstanden til nærmeste vegg, i ruter
    for (let k = 0; k < N; k++) d[k] = lab[k] < 0 ? 0 : R + 2; const D = 1.4142;
    for (let j = 0; j < ny; j++) for (let i = 0, k = j * nx; i < nx; i++, k++) { let v = d[k]; if (!v) continue; if (i) v = Math.min(v, d[k - 1] + 1); if (j) { v = Math.min(v, d[k - nx] + 1); if (i) v = Math.min(v, d[k - nx - 1] + D); if (i < nx - 1) v = Math.min(v, d[k - nx + 1] + D); } d[k] = v; }
    for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1, k = j * nx + i; i >= 0; i--, k--) { let v = d[k]; if (!v) continue; if (i < nx - 1) v = Math.min(v, d[k + 1] + 1); if (j < ny - 1) { v = Math.min(v, d[k + nx] + 1); if (i < nx - 1) v = Math.min(v, d[k + nx + 1] + D); if (i) v = Math.min(v, d[k + nx - 1] + D); } d[k] = v; }
    const eta = this.eta ||= new Float32Array(nx); for (let i = 0; i < nx; i++) eta[i] = Math.min(ny, Math.floor((this.hoydeVed(x0 + (i + .5) * dx) - y0) / dx + .5)); // antall våte rader i kolonna
    // Vannet deles i bassenger: de videste stedene først, og så utover mot det trange. Der to bassenger møtes, er det enten samme vann
    // (det smalner ikke), eller en åpning mellom to rom. Det bassenget som når kanten av rutenettet, er sjøen
    const Q = 4, bot = this.bot ||= new Int32Array(R * Q + 2), rek = ko, H = this.H ||= new Int32Array(N), F = [], topp = [], sjo = []; bot.fill(0); H.fill(-1); let n = 0; const finn = a => { while (F[a] !== a) a = F[a] = F[F[a]]; return a; };
    for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) if (!lab[k] && j < eta[i]) { bot[R * Q - Math.min(R * Q, (d[k] * Q) | 0) + 1]++; n++; } for (let i = 1; i < bot.length; i++) bot[i] += bot[i - 1]; for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) if (!lab[k] && j < eta[i]) rek[bot[R * Q - Math.min(R * Q, (d[k] * Q) | 0)]++] = k;
    const dor = new Map(); for (let q = 0; q < n; q++) {
      const k = rek[q], i = k % nx, dk = Math.min(R, d[k]), kant = i === 0 || i === nx - 1 || (k < nx && this.bunn < this.y0); let a = -1; for (let r = 0; r < 4; r++) { if ((r === 0 && i === nx - 1) || (r === 1 && i === 0)) continue; const m = k + (r === 0 ? 1 : r === 1 ? -1 : r === 2 ? nx : -nx); if (m < 0 || m >= N || H[m] < 0) continue; const b = finn(H[m]); if (a < 0) { a = b; continue; } if (a === b) continue;
        const [u, v] = topp[a] >= topp[b] ? [a, b] : [b, a]; if (topp[v] - dk <= 1.25 || (sjo[u] && sjo[v])) { F[v] = u; sjo[u] ||= sjo[v]; if (sjo[u]) topp[u] = 99; a = u; } else { const n = u < v ? u * 1e5 + v : v * 1e5 + u; if (!dor.has(n)) dor.set(n, [u, v, dk, k]); a = u; } }
      if (a < 0) { a = F.length; F.push(a); topp.push(dk); sjo.push(false); } if (kant && !sjo[a]) { sjo[a] = true; topp[a] = 99; } H[k] = a;
    }
    const nr_ = new Map(), rom = []; for (let q = 0; q < n; q++) { const k = rek[q], a = finn(H[k]); if (sjo[a]) { lab[k] = 1; continue; } let C = nr_.get(a); if (!C) { nr_.set(a, C = { nr: rom.length + 2, n: 0, rad: new Map(), dorer: [], dor: 0 }); rom.push(C); } lab[k] = C.nr; const i = k % nx, j = (k / nx) | 0, s = C.rad.get(j); C.n++; if (!s) C.rad.set(j, { n: 1, a: i, b: i, c: [i] }); else { s.n++; s.c.push(i); if (i < s.a) s.a = i; if (i > s.b) s.b = i; } }
    this.dorer = new Map(); for (const [a, b, v, k] of dor.values()) { const A = finn(a), D = finn(b); if (A === D) continue; const u = nr_.get(A) || null, w = nr_.get(D) || null; if (!u && !w) continue; const n = Math.min(u?.nr || 1, w?.nr || 1) * 1e4 + Math.max(u?.nr || 1, w?.nr || 1), g = this.dorer.get(n); if (!g || g.v < v) this.dorer.set(n, { a: u, b: w, v: Math.max(.5, v), k }); }
    for (const g of this.dorer.values()) { for (const [C, o] of [[g.a, g.b], [g.b, g.a]]) if (C && (!C.dor || g.v > C.dor)) { C.dor = g.v; C.ut = !o; } }
    return rom;
  }

  // Vannet i rommene følger med fra bildet før. Rom som deler seg eller slår seg sammen, deler og samler vannet
  _fyll(rom, dt) {
    const { nx, dx, x0, y0, lab, gml, N } = this, A = dx * dx, g = this.w.g || 9.81, til = this.rom.map(() => new Map()), sjo = new Map(); for (let k = 0; k < N; k++) { const a = lab[k], b = gml[k]; if (a < 2) continue; if (b >= 2 && !this.rom[b - 2]?.full) { const q = til[b - 2]; q?.set(a, (q.get(a) || 0) + 1); } else if (b >= 1) sjo.set(a, (sjo.get(a) || 0) + 1); }
    for (const C of rom) C.V = 0; this.rom.forEach((P, i) => { let s = 0; for (const n of til[i].values()) s += n; for (const [a, n] of til[i]) { rom[a - 2].V += P.V * n / s; } });
    const niva = C => { let v = C.V; if (v >= C.tak * .985 - A * .5) return Infinity; for (const j of C.J) { const s = C.rad.get(j).n * A; if (v <= s) return y0 + (j + v / s) * dx; v -= s; } return Infinity; };
    for (const C of rom) { C.tak = C.n * A; C.J = [...C.rad.keys()].sort((a, b) => a - b); const s1 = sjo.get(C.nr) || 0; if (s1 > .4 * C.n) C.V = C.tak; /* noe la seg rundt et stykke sjø. Det du tegner, er tørt inni når du slipper, også om det er hull i det */ if (C.n < 14 && C.ut) C.V = C.tak; C.V = Math.min(C.V, C.tak); C.inn = 0; C.y = niva(C); }
    // Gjennom hver åpning renner det fra der vannet står høyest, så fort som høydeforskjellen gir
    for (const D of this.dorer.values()) { const i = D.k % nx, j = (D.k / nx) | 0, x = x0 + (i + .5) * dx, y = y0 + j * dx, bred = (j + D.v + 1.5 >= this.eta[i] ? .67 * D.v /* over ripa: bare det som står over kanten */ : 2 * D.v + .5) * dx, ute = this.hoydeVed(x), h = C => (!C || C.y === Infinity ? ute : C.y), a = h(D.a), b = h(D.b), fall = Math.max(a, y) - Math.max(b, y); if (!fall) continue; const [fra, til, f] = fall > 0 ? [D.a, D.b, fall] : [D.b, D.a, -fall], q = Math.min(.62 * bred * Math.sqrt(2 * g * f) * dt, fra && fra.y !== Infinity ? fra.V * .5 : Infinity, til ? til.tak - til.V : Infinity); if (!(q > 0)) continue; if (til) { til.V += q; if (q / dt > til.inn) { til.inn = q / dt; til.dorp = [x, y + dx * .5]; til.dorv = D.v; } } if (fra && fra.y !== Infinity) fra.V -= q; }
    for (const C of rom) { C.y = niva(C); if (C.V <= 1e-12) C.y = -Infinity; C.full = C.y === Infinity;
    } this.rom = rom;
  }

  steg(dt) {
    const { w, dx, x0, y0, nx, ny } = this, g = w.g || 9.81; this.tid += dt; this._krus(dt); const T = [], F = []; for (const t of w.ting) { if (!t.flate || t.type === 'presse') continue; const f = w.verdensflate(t); T.push(f); if (t.dyn) F.push([t, f, -T.length]); } this._fyll(this._kart(T), dt);
    const lab = this.lab, nivaVed = (x, y, eget, xk) => { const i = Math.floor((x - x0) / dx), j = Math.floor((y - y0) / dx); if (i < 0 || i >= nx || j < 0) return this.hoydeVed(xk); if (j >= ny) return -Infinity; const a = lab[j * nx + i]; if (a < 0) return a === eget ? NaN : undefined; if (a < 2) return a ? this.hoydeVed(xk) : -Infinity; const C = this.rom[a - 2]; return C.full ? this.hoydeVed(xk) : C.y; };
    for (const [t, f, eget] of F) {
      let fx = 0, fy = 0, mo = 0, kyy = 0, kya = 0, kay = 0, kaa = 0, vx = 0, vy = 0, vl = 0, ol = 0, xa = Infinity, xb = -Infinity; const pkt = [], ti = t.t || w.t, c = RHO * g * ti; for (const r of f) {
        const A = G.ringArea(r), s = (r === f[0] ? 1 : -1) * (A > 0 ? 1 : -1); if (r !== f[0] && Math.abs(A) < 40 * dx * dx) continue;
        // Hvor høyt vannet står utenfor hver bit av kanten. Der to ting ligger inntil hverandre, siver vannet inn fra siden
        const Q = []; for (let i = 0; i < r.length; i++) {
          const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-12) continue; const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, nxx = uy * s, nyy = -ux * s, n = Math.max(1, Math.ceil(L / (1.5 * dx))), ds = L / n;
          for (let k = 0; k < n; k++) { const x = p[0] + ux * ds * (k + .5), y = p[1] + uy * ds * (k + .5); let h = NaN; for (let e = .5; e < 4 && Number.isNaN(h); e += .5) h = nivaVed(x + nxx * dx * e, y + nyy * dx * e, eget, x); Q.push([x, y, uy, nxx, nyy, ds, h === undefined ? NaN : h, i, this.hoydeVed(x)]); }
        } const K = Q.findIndex(q => !Number.isNaN(q[6])); if (K < 0) continue; for (let i = 1; i < Q.length; i++) { const a = Q[(K + i) % Q.length]; if (Number.isNaN(a[6])) { const f = Q[(K + i - 1) % Q.length]; a[6] = f[6] === f[8] ? a[8] : f[6]; } }
        { for (const [x, y, uy, nxx, nyy, ds, h, ei] of Q) { ol += ds; if (!(h > y - Math.abs(uy) * ds)) continue;
            // Biten kan stikke opp av vannet. Da teller bare den våte delen
            const yt = y + Math.abs(uy) * ds / 2, yb = y - Math.abs(uy) * ds / 2; if (h <= yb) continue; const v = yt > h ? (h - yb) / (yt - yb) : 1, dy = h - (yt > h ? (h + yb) / 2 : y), l = ds * v, P = c * dy * l, ax = x - t.x, ay = y - t.y, X = -P * nxx, Y = -P * nyy;
            fx += X; fy += Y; mo += ax * Y - ay * X; vl += l; vx += x * l; vy += y * l; if (h === this.hoydeVed(x)) { if (x < xa) xa = x; if (x > xb) xb = x; } if (t.fem && P > 0) { const p = pkt.at(-1); if (p && p[4] === ei && p[5] === r && p[6] < 3.5 * dx) { const a = p[7] / (p[7] + P); p[0] = p[0] * a + x * (1 - a); p[1] = p[1] * a + y * (1 - a); p[2] += X; p[3] += Y; p[6] += l; p[7] += P; } else pkt.push([x, y, X, Y, ei, r, l, P]); } const kk = c * l, ar = ax * nyy - ay * nxx; if (h === this.hoydeVed(x) || h > this.y - .5 * this.hoyde - dx) { kyy -= kk * nyy; kay -= kk * ar; } kya -= kk * ax * nyy; kaa -= kk * ax * ar;
          }
        }
      }
      const var_ = t._sjo, foer = var_?.vaat || 0, vaat = ol ? vl / ol : 0; t._sjo = { fx, fy, m: mo, kyy: Math.max(0, kyy), kya, kay, kaa: Math.max(0, kaa), y0: t.y, a0: t.a, pkt, vaat, oppd: fy }; const lv = t.pb.getLinearVelocity(), S = w.S;
      if (!vl) continue; if (!t.pb.isAwake()) t.pb.setAwake(true); const cx = vx / vl, cy = vy / vl;
      // Vannet bremser. Litt av farten går med til å lage bølger, resten til virvler
      const [ux, uy] = this.fartVed(cx, cy), rx = lv.x / S - ux, ry = lv.y / S - uy, v = Math.hypot(rx, ry), kg = t.kg || 1, areal = t.areal || Math.PI * (t.str || 0) ** 2, B = Math.sqrt(areal), lin = (this.tid < 1.5 ? 1.1 : .28) /* det sjøsettes rolig */ * Math.sqrt(Math.max(0, kyy) / kg), kv = .7 * RHO * Math.max(B, .5 * vl / 2) * ti * vaat * v / kg, qx = 1 / (1 + (kv + .25 * lin) * dt), qy = 1 / (1 + (kv + lin) * dt), dvx = rx * (qx - 1), dvy = ry * (qy - 1), om = t.pb.getAngularVelocity(), I = t.pb.getInertia() / S / S, ho = Math.sqrt(Math.max(0, kaa) / I), kr = .12 * RHO * (vl / 2) ** 4 * ti * vaat * Math.abs(om) / I;
      // Bølger og vind skyver i samme retning hele tiden. Alt som flyter, ligger for anker, og da krenger skipet slik det skal
      let ank = 0; t._driv = (t._driv ?? 0) + (lv.x / S - (t._driv ?? 0)) * Math.min(1, dt / 1.2); { if (w.grip?.t === t || t._x0 === undefined) t._x0 = t.x; const maks = (w.vind ? .2 : .08) * g * Math.min(1, vaat * 5), L = w.bredde; const last = Math.max(1, Math.min(12, fy / (kg * g))); /* ankeret holder også det som ligger om bord */ ank = -last * Math.max(-maks, Math.min(maks, t._driv * 2.5 * Math.sqrt(1.2 / L) + (t.x - t._x0) * (w.vind ? 8 : 2.4) * 1.2 / L)) * dt; }
      t.pb.setLinearVelocity({ x: lv.x + (dvx + ank) * S, y: lv.y + dvy * S }); t.pb.setAngularVelocity(om / (1 + (.16 * ho + kr) * dt) + ((cx - t.x) * dvy - (cy - t.y) * (dvx + ank)) * kg / I);
      if (kyy > 0 && xb > xa && this.tid > .2) this._fortreng(xa, xb, -lv.y / S, dt);
      if (foer < .02 && vaat > .02 && w.tid > .15) { const slag = -lv.y / S; if (slag > .12 * Math.sqrt(g * w.bredde)) this._plask(f, slag); }
    }
    for (const q of this.drypp) { q.vy -= g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.t += dt; } this.drypp = this.drypp.filter(q => q.t < 3 && (q.vy > 0 || q.y > this.hoydeVed(q.x)));
  }
  // Hvor tørt det er i hver rute, 0–255. I veggene glir det jevnt fra det ene til det andre, så kanten havner midt i veggen når bildet forstørres
  tort() {
    const { nx, ny, N, lab, rom } = this, D = this._D ||= new Float32Array(N), K = this._K ||= new Int8Array(N); let q = []; for (let k = 0; k < N; k++) { const a = lab[k]; K[k] = a > 0 ? 1 : 0; D[k] = a > 1 && !rom[a - 2].full ? 1 : 0; }
    const nabo = (k, f) => { const i = k % nx, j = (k / nx) | 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && i + a >= 0 && i + a < nx && j + b >= 0 && j + b < ny) f(k + b * nx + a); };
    for (let k = 0; k < N; k++) if (lab[k] > 1 && D[k]) nabo(k, m => { if (!K[m]) { K[m] = 2; q.push(m); } }); for (let r = 0; r < 7 && q.length; r++) { const V = q.map(k => { let s = 0, n = 0; nabo(k, m => { if (K[m] === 1) { s += D[m]; n++; } }); return n ? s / n : 0; }), ny_ = []; q.forEach((k, i) => { D[k] = V[i]; }); for (const k of q) K[k] = 1; if (r < 6) for (const k of q) if (D[k] > .02) nabo(k, m => { if (!K[m]) { K[m] = 2; ny_.push(m); } }); q = ny_; } return D;
  }
  // Rommet rad for rad, med veggrutene rundt, så tegningen går helt inn til skroget: [[rad, [[fra, til], …]], …]
  flate(C) {
    if (C.fl) return C.fl; const { nx, ny, lab } = this, M = new Map(), pa = (i, j) => { if (i < 0 || j < 0 || i >= nx || j >= ny) return; let s = M.get(j); if (!s) M.set(j, s = new Set()); s.add(i); }; for (const [j, q] of C.rad) for (const i of q.c) { pa(i, j); for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (lab[(j + b) * nx + i + a] < 0) pa(i + a, j + b); }
    return C.fl = [...M].map(([j, s]) => { const c = [...s].sort((a, b) => a - b), o = []; let u = c[0], v = u; for (let k = 1; k < c.length; k++) { if (c[k] === v + 1) v = c[k]; else { o.push([u, v]); u = v = c[k]; } } o.push([u, v]); return [j, o]; });
  }
  // Kreftene inn i bevegelsen, for hvert delsteg. Leddene k er hvor mye oppdriften endrer seg når tingen flytter seg litt
  dytt(t, pl) { const q = t._sjo; if (!q || !q.vaat) return; const S = this.w.S, dy = t.pb.getPosition().y / S - q.y0, da = t.pb.getAngle() - q.a0; t.pb.applyForceToCenter(pl.Vec2(q.fx * S, (q.fy - q.kyy * dy - q.kya * da) * S), true); t.pb.applyTorque((q.m - q.kay * dy - q.kaa * da) * S * S, true); }
  _plask(f, v) { const b = G.bounds(f), n = Math.min(26, 6 + Math.round(v * 8)); this.w.hendelser?.push({ type: 'plask', x: (b[0] + b[2]) / 2, y: this.y, niva: Math.min(1, .25 + .75 * v / Math.sqrt(2 * (this.w.g || 9.81) * this.w.bredde * .3)), stor: (b[2] - b[0]) / this.w.bredde }); for (let i = 0; i < n && this.drypp.length < 90; i++) { const h = i % 2 ? 1 : -1, a = Math.random(); const x = h > 0 ? b[2] : b[0]; this.drypp.push({ x, y: this.hoydeVed(x) + this.dx, vx: h * v * (.1 + .5 * a), vy: v * (.35 + .75 * Math.random()), t: 0, r: .6 + 1.2 * Math.random() }); } }
}
