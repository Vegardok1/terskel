// Dalen spiller: byggverkene er instrumentene. Hver del klinger med sine egne overtoner, regnet av formen og stoffet (tone.js).
// Tonen flyttes til den som står i melodien, og får henge litt lenger enn den ville gjort på et bord, som med et rør under.
import { klang, slag, note, midi } from './tone.js';
import { tunstaver } from './klangtun.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), myk = u => (u = klem(u, 0, 1)) * u * (3 - 2 * u), hz = m => 440 * 2 ** ((m - 69) / 12);
export const HENG = { glass: 1.7, staal: 2.4, is: 1.2, betong: .6, gran: .36, akryl: .5, pla: .42, pepperkake: .34, isopor: .16, gummi: .24 }; // sekunder tonen henger ved 440 Hz
export const LYS = ['#f3e2a4', '#f0a93c', '#d8476a', '#7a49c4', '#3a7fe0', '#35c4a4', '#b9dd55'];
export const TAKTER = 20, STEMME = 3.4; // takter før sluttakkorden, og sekundene de stemmer seg

// Delene som kan spille i ett byggverk: de tre største, med tonen og det beste stedet å slå
export function staver(w, antall = 3) {
  const ut = []; for (const t of w.ting.filter(t => t.fem && t.type === 'del' && t.dyn && t.mat).sort((a, b) => b.areal - a.areal).slice(0, antall)) {
    let k; try { k = klang(w, t, 5); } catch { /* for liten eller for rar */ } if (!k?.hz.length || !(k.hz[0] > 0)) continue; const R = t.flate[0], n = Math.max(1, Math.floor(R.length / 28)); let best = null; for (let i = 0; i < R.length; i += n) { const p = R[i], a = slag(t, k, ...p), v = Math.abs(a[0]) + .15 * (p[1] - t.fem.cy) / (t.bbox || 1); if (!best || v > best.v) best = { v, p, a }; }
    ut.push({ t, k, p: best.p, m0: midi(k.hz[0]), del: deltoner(k.hz, best.a, t.mat.id) });
  } return ut;
}
// Deltonene i forhold til grunntonen: [forhold, styrke, sekunder ved 440 Hz]. De som ligger tett på grunntonen, er svake, så tonen blir klar
export function deltoner(f, a, mat) { const T = HENG[mat] ?? .4, a0 = Math.abs(a[0]) || 1; return f.map((h, i) => { const r = h / f[0], s = i ? klem(Math.abs(a[i]) / a0, 0, 1) * (r < 1.9 ? .08 : .34) * r ** -.35 : 1; return [r, s, T * r ** -.85]; }).filter(([r, s]) => s > .015 && r < 14); }

// Delen s (fra staver) T sekunder etter et slag, som en ting tegneren kan vise: formen skjelver, og stripene med den
export function skjelv(s, T, styrke = 1, utslag = .012, tau = .42, farge = 1) {
  const t = s.t; const f = t.fem, N = f.n; if (!s.vis) { s.M = s.k.modi.slice(0, 4).map((m, i) => { const S = new Float32Array(3 * N); f.stress(m.u, S); return { m, S, r: Math.min(5, s.k.hz[i] / s.k.hz[0]), a: (s.del[i]?.[1] ?? .1) ** .7 * (i ? .5 : 1) }; }); let um = 0, sm = 0; const q0 = s.M[0]; for (let i = 0; i < N; i++) { um = Math.max(um, Math.hypot(q0.m.u[2 * i], q0.m.u[2 * i + 1])); sm = Math.max(sm, Math.hypot(q0.S[3 * i] - q0.S[3 * i + 1], 2 * q0.S[3 * i + 2])); } const v = s.vis = Object.create(t); v.u = new Float32Array(2 * N); v.s = new Float32Array(3 * N); v.ganger = 1; v.rev = 1; v.vis = { x: 0, y: 0, a: 0 }; s.uk = t.bbox / (um || 1); s.sk = 2.6 * t.mat.ft / t.mat.orden / (sm || 1); }
    const v = s.vis; v.u.fill(0); v.s.fill(0); const d = Math.exp(-T / tau) * Math.min(1, T / .03 + .3) * styrke; for (const q of s.M) { const c = q.a * d * Math.cos(2 * Math.PI * 2.1 * q.r * T); for (let i = 0; i < v.u.length; i++) v.u[i] += c * s.uk * utslag * q.m.u[i]; for (let i = 0; i < v.s.length; i++) v.s[i] += c * farge * s.sk / 6 * q.S[i]; } v.rev++; return v;
}

export class Orkester {
  constructor(dal) { Object.assign(this, { dal, M: null, S: [], hendt: [], venter: [], flammer: [], sist: new Map(), nr: 0, naa: 0, t0: Infinity, t1: Infinity, slutt: Infinity }); }
  get c() { return this.M.c; }
  // De som er med, fra vest mot øst. Det som har falt, får være i fred, hvis det er noe annet å spille på
  velgSpillere() { const L = this.dal.staar.filter(q => q.klar !== false).sort((a, b) => a.x - b.x), S = L.filter(q => q.res?.holdt !== false); return S.length ? S : L; }
  start(M) {
    this.M = M; const t0 = M.konsert(this, STEMME), c = this.c, V = this.dal.app.view; this.S = this.velgSpillere(); const b = Math.max(5, (V.w - 2 * Math.abs(this.dal._dx() * V.k)) / this.dal._hoyde() / this.dal.fjernt * .92); this.grupper = []; for (const q of this.S) { const g = this.grupper.at(-1); g && q.x + Math.min(q.w, 7) / 2 - g.fra < b ? g.L.push(q) : this.grupper.push({ fra: q.x - Math.min(q.w, 7) / 2, L: [q] }); }
    for (const g of this.grupper) g.x = (g.L[0].x + g.L.at(-1).x) / 2; /* er det mange, spiller de i tur og orden, minst en takt hver */ if (this.grupper.length > TAKTER) { const n = this.grupper.length, L = this.grupper; this.grupper = Array.from({ length: TAKTER }, (_, i) => L[Math.floor(i * n / TAKTER)]); }
    this.t0 = t0; this.t1 = this.t0 + TAKTER * this.M.lengde; this.slutt = this.t1 + 7; let i = 0; const forst = this.grupper[0].L, n = forst.length; for (const q of forst) { const t = c.currentTime + .5 + i++ * Math.min(.5, 2.4 / n); this.venter.push({ stem: q, t }); } return this;
  }
  gruppe(t) { return this.grupper[klem(Math.floor((t - this.t0) / (this.t1 - this.t0) * this.grupper.length), 0, this.grupper.length - 1)]; }
  _klar(q) { if (q.hus && q.ferdig && q.staver?.w !== q.hus.w) { q.staver = q.tun ? tunstaver(q.hus.w, q.o.id, deltoner) : staver(q.hus.w); q.staver.w = q.hus.w; } return q.staver?.length ? q.staver : null; }
  // Hvem tar tonen: en som er i bildet, som ikke nettopp spilte, og som har en del nær den tonen. Melodien vil ha noe som henger
  _velg(m, t, rolle) {
    const G = this.gruppe(t).L, rad = rolle.startsWith('rad') ? G[+rolle[3] % G.length] : null; let best = null; for (const q of G) { const L = this._klar(q); if (!L) continue; const siden = t - (this.sist.get(q) ?? -9); if (rolle === 'klokke' && !q.tun) continue; if (q.tun) { const v = this._tun(q, L, m, rolle); if (v && (!best || v.v > best.v)) best = v; continue; } for (const s of L) { const d = Math.abs(((m - s.m0) % 12 + 18) % 12 - 6), h = HENG[s.t.mat.id] ?? .4, v = -d * .12 - (rad ? (q === rad ? -2.5 : 0) : siden < .2 ? 3 : siden < .7 ? .5 : 0) + (rolle === 'sang' ? 1.2 * Math.min(1.2, h) : -.3 * h) + ((this.nr * 7919 + q.i * 31 + Math.round(m) * 13) % 17) / 17 * .7; if (!best || v > best.v) best = { v, q, s }; } } return best;
  }
  // Instrumentene på klangtunet er stemt, så de tar bare toner de har. Glasset synger, planken plukker, og klokkene slår når akkorden skifter
  _tun(q, L, m, rolle) { const kl = L[0].klokke, vil = kl ? (rolle === 'klokke' ? 9 : rolle === 'slutt' ? 1 : -9) : q.o.id === 'stemden' ? (rolle === 'sang' ? 4 : rolle === 'dobbel' ? -9 : 1) : rolle === 'sang' ? 1.5 : 3; if (vil < 0 && !(kl && rolle === 'rad4') || (rolle === 'klokke' && !kl)) return null; for (const d of [0, 12, -12]) { const s = L.find(s => s.stemt === m + d); if (s) return { v: vil - Math.abs(d) / 24, q, s, m: m + d }; } return null; }
  // En tone fra musikken. Gir false når ingen kan ta den, så glasset spiller den i stedet
  spill(m, t, a, lengde = 1, rolle = '') {
    this.nr++; const b = this._velg(m, t, rolle); if (!b) return false; this._slaa(b.q, b.s, b.m ?? m, t, a, lengde, rolle); return true;
  }
  _slaa(q, s, m, t, a, lengde, rolle) { this.sist.set(q, t); const V = this.dal.app.view, pan = klem((q.x - this.gruppe(t).x) / (V.w / 2 / V.k) * .7, -.75, .75), f = hz(m), T = (440 / f) ** .45 * (rolle === 'sang' ? Math.max(1, Math.min(2.2, lengde * .9)) : 1); this.M.modal(f, s.del.map(([r, k, tau]) => [r, k, klem(tau * T, .05, 4)]), t, a, pan); this.venter.push({ q, s, m, t, a, rolle }); }
  // Du kan slå selv: byggverket du trykker på, tar den nærmeste tonen i akkorden som spilles nå
  medspill(q, s0 = null) { const L = this._klar(q); if (!L) return false; const c = this.c; if (s0) { this._slaa(q, s0, s0.m0, c.currentTime + .01, .085, 1.5, 'sang'); return true; } const P = this.M.akkord(c.currentTime), s = L[this.nr++ % L.length], m = [...P].sort((a, b) => Math.abs(a - s.m0) % 12 - Math.abs(b - s.m0) % 12)[this.nr % 2]; this._slaa(q, s, m + (this.nr % 3 ? 0 : 12), c.currentTime + .01, .085, 1.5, 'sang'); return true; }

  // Kalles for hvert bilde: slipper løs det du skal se, i samme øyeblikk som du hører det
  steg() {
    this.hendt = this.hendt.filter(e => this.dal.tid - e.v0 < 2.2); this.flammer = this.flammer.filter(e => this.dal.tid - e.v0 < 4); if (!this.M) return; const c = this.c, naa = this.naa = c.currentTime - Math.min(.2, c.outputLatency || c.baseLatency || 0), { dal } = this; for (const q of this.gruppe(naa + 1).L) if (!q.staver || q.staver.w !== q.hus?.w) { this._klar(q); break; } /* regn ut neste gruppe i god tid, ett byggverk om gangen */ for (const q of this.gruppe(naa + 5).L) if (q.ferdig && q.staver?.w !== q.hus.w) { this._klar(q); break; }
    const naa_ = this.venter.filter(e => e.t <= naa); this.venter = this.venter.filter(e => e.t > naa); naa_.forEach(e => { if (e.stem) { const L = this._klar(e.stem); if (L) { const s = L[0], m = 69 + 12 * klem(Math.round((s.m0 - 69) / 12), -1, 1); this._slaa(e.stem, s, m, c.currentTime + .02, .06, 1.2, 'stem'); } return; } if (naa - e.t < .5) { e.v0 = dal.tid; this.hendt.push(e); e.q.slag = e; dal.spilte?.(e); if (e.rolle === 'sang' || e.rolle === 'slutt' || this.nr % 3 === 0) this.flammer.push(e); } });
    if (naa > this.slutt) dal.konsertSlutt();
  }
  // Utenom konserten: ett slag, og da klinger det i sin egen, ekte tone
  ekte(q, s = this._klar(q)?.[0]) { if (!s) return null; const e = { q, s, m: s.m0, a: .07, rolle: 'ekte', v0: this.dal.tid }; this.hendt.push(e); this.flammer.push(e); q.slag = e; return s.stemt ? { hz: s.del.map(d => d[0] * hz(s.m0)), tau: s.del.map(d => d[2] * (s.klokke ? 1 : (440 / hz(s.m0)) ** .45)), a: s.del.map(d => d[1]), f: hz(s.m0) } : { hz: s.k.hz, tau: s.k.tau, a: slag(s.t, s.k, ...s.p), f: s.k.hz[0] }; }
  // Slaget i takten, 0 til 1, og hvor mye folk danser
  get slagfase() { return ((this.naa - this.t0) / this.M.slag % 1 + 1) % 1; }
  get dans() { return !this.M ? 0 : myk((this.naa - this.t0 - 2 * this.M.lengde) / 3) * myk((this.t1 + 1.5 - this.naa) / 1.5); }
  _farge(m) { return LYS[Math.round(m * 7 / 12 * 4) % 7]; }
  // Verdenen med svingningen i den delen som ble slått, så stripene skjelver i den (samme regning som «Bank på»)
  verden(q) {
    const e = q.slag, w = q.hus.w; if (!e || this.dal.app.ro) return w; if (q.tun) { const M = new Map(); for (const h of this.hendt) if (h.q === q && this.dal.tid - h.v0 < 1.1 && w.ting.includes(h.s.t)) M.set(h.s.t, h); /* flere kan skjelve samtidig */ const V = new Map([...M].slice(-6).map(([t, h]) => [t, skjelv(h.s, this.dal.tid - h.v0, klem(h.a / .07, .55, 1.25), .02)])); return V.size ? Object.assign(Object.create(w), { ting: w.ting.map(u => V.get(u) || u) }) : w; } const T = this.dal.tid - e.v0, t = e.s.t; if (T > 1.1 || !w.ting.includes(t)) return w; const v = skjelv(e.s, T, klem(e.a / .07, .55, 1.25)); return Object.assign(Object.create(w), { ting: w.ting.map(u => (u === t ? v : u)) });
  }
  punkt(e) { const { q, s } = e, p = q.hus.w._ver(s.t, s.stemt ? [0, 0] : s.p), cx = (q.a[0] + q.a[2]) / 2; return [q.x + (p[0] - cx) * q.s, q.y - .16 + (p[1] - q.a[1]) * q.s]; }
  // Lyset rundt det som ble slått, ringene og navnet på tonen, og gnisten som stiger opp til nordlyset
  tegn(x, sk, k, T, lys) {
    const { dal } = this, Y0 = sk(0, 0)[1], nyest = new Map(); const hvem = e => (e.q.tun ? e.s : e.q); for (const e of this.hendt) (nyest.get(hvem(e)) || nyest.set(hvem(e), []).get(hvem(e))).unshift(e); x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; for (const e of this.hendt) {
      if (!e.q.hus || !e.s) continue; const u = dal.tid - e.v0, [X, Y] = sk(...(e.P ||= this.punkt(e))), f = this._farge(e.m), styrke = klem(e.a / .06, .5, 1.3) * (e.q.tun ? .55 : 1), v = 1 - myk(u / 1.1); if (X < -90 || X > dal.app.view.w + 90) continue; const nr = nyest.get(hvem(e)).indexOf(e);
      if (v > 0 && nr < 3) { const r = (e.q.tun ? .75 : 1) * (.55 + .5 * styrke) * k * (1 + .5 * u), g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, f + (lys ? 'cc' : '99')); g.addColorStop(1, f + '00'); x.globalCompositeOperation = lys ? 'multiply' : 'lighter'; x.globalAlpha = v * [.85, .4, .2][nr]; x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r); x.globalCompositeOperation = 'source-over'; if (!dal.app.ro) { x.strokeStyle = f; for (const d of [0, .16]) { const w = u - d; if (w <= 0 || w > 1) continue; x.globalAlpha = (1 - w) ** 1.6 * (d ? .5 : .9); x.lineWidth = Math.max(1, (lys ? .085 : .05) * k * (1 - w)); x.beginPath(); x.arc(X, Y, (.12 + 1.15 * (1 - (1 - w) ** 2) * styrke) * k, 0, 7); x.stroke(); } } }
      if (e.rolle && u < 1.5 && nr < 2) { const st = klem(.27 * k, 11, 19); x.globalAlpha = myk(u / .12) * (1 - myk((u - .8) / .7)); x.font = `700 ${st}px ${T.mono}`; x.fillStyle = lys ? '#23272b' : '#fff'; if (!lys) { x.shadowColor = '#000a'; x.shadowBlur = 5; } x.fillText(note(hz(e.m)).navn.replace(/-?\d+$/, ''), X, Y - (.62 + .5 * myk(u / 1.2)) * k); x.shadowBlur = 0; }
      if (!dal.app.ro && this.flammer.includes(e)) { const w = u / 1.15; if (w < 1) { const y = Y + (Y0 * .3 - Y) * w * w * (3 - 2 * w), xx = X + Math.sin(w * 5 + e.m) * .22 * k, r = Math.max(2, .07 * k); x.globalCompositeOperation = lys ? 'source-over' : 'lighter'; for (let i = 0; i < 6; i++) { const v = Math.max(0, w - i * .018), yy = Y + (Y0 * .3 - Y) * v * v * (3 - 2 * v); x.globalAlpha = (1 - i / 6) * .85 * myk(w / .1) * (1 - w * .5); x.fillStyle = f; x.beginPath(); x.arc(xx + Math.sin(v * 5 + e.m) * .22 * k - Math.sin(w * 5 + e.m) * .22 * k, yy, r * (1 - i * .12), 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over'; } e.X = X / dal.app.view.w; }
    } x.restore();
  }
  // Nordlyset svarer: et bånd flammer opp der gnisten kom fram. y er det lille bildet nordlyset tegnes i
  nordlys(y, B, stripe) { for (const e of this.flammer) { const u = this.dal.tid - e.v0 - (this.dal.app.ro ? 0 : 1.05); if (u < 0 || u > 2.9 || e.X === undefined) continue; const a = .5 * myk(u / .25) * (1 - myk((u - .3) / 2.6)) * klem(e.a / .06, .6, 1.2) / (1 + .35 * this.flammer.filter(f => f !== e && f.v0 > e.v0 && Math.abs((f.X ?? 9) - e.X) < .08).length), X = e.X * B, b = 5 + 7 * u, l = 30 + 10 * (e.m % 5) / 4; for (let i = -14; i <= 14; i += 2) { const v = a * Math.exp(-((i / b) ** 2)); if (v < .03) continue; y.globalAlpha = Math.min(1, v); y.drawImage(stripe(this._farge(e.m)), X + i, 34 + 3 * Math.sin(i * .4 + u * 2) - l, 3, l * 1.2); } } }
}
