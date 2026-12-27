// Fjorden øst i dalen: der ligger skipene du har bygd. I uværet blir ikke de tyngre, for da blir vannet det også.
// I stedet vokser bølgene, og vinden tar hardere. Skroget, vannet inni og velten regnes av den samme sjøen som på benken.
import { Hus } from './dalen.js';
import * as G from './geom.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), myk = u => (u = klem(u, 0, 1)) * u * (3 - 2 * u);
export const iFjorden = o => !!o.scene.hav && !o.poeng;
export const VANN = -.14, BUNN = -2.7, INN = 3.4, VEKST = 7, ROLIG = 2.5; // hvor høyt vannet står og hvor dypt det er, hvor langt fra siste tomt stranda er, og sekundene bølgene vokser og så holder seg

// Utsnittet av skipet, med plass til at det krenger, og hvor stort det skal være i dalen
export function skipsramme(o, egne) {
  let b = [Infinity, Infinity, -Infinity, -Infinity]; const ta = (x0, y0, x1, y1) => { b = [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)]; };
  for (const t of [...(egne?.ting?.length ? egne : o.losning).ting, ...o.scene.ting]) if (t.type === 'lodd' || t.type === 'kule') { const r = t.str || .05; ta(t.x - r, t.y - r, t.x + r, t.y + r); } else if (t.type === 'del' && t.flate) { const q = G.bounds(t.flate); ta(...q); }
  const B = b[2] - b[0], H = b[3] - b[1], s = Math.min(3.1 / B, 5 / H), px = Math.max(.3 * B, .55 * H), a = [b[0] - px, b[1] - .3 * Math.max(H, B) * .6, b[2] + px, b[3] + .12 * Math.max(H, B)];
  return { a, s, w: (a[2] - a[0]) * s, hoy: (a[3] - a[1]) * s, topp: (b[3] - a[1]) * s, skrog: B * s, y: VANN + .16 - (o.scene.hav.y - a[1]) * s };
}

export const bolge = (o, f) => .075 * o.scene.bredde * (f - 1) + .012 * o.scene.bredde; // hvor høye bølgene er når uværet er f, i meter

export class SkipHus extends Hus {
  constructor(M, o, egne) {
    super(M, o, egne); const w = this.w; w.lett = true; w.hav = { y: o.scene.hav.y, hoyde: 0, lengde: 1.15 * w.bredde }; this.vind0 = w.vind?.fart || 0; this.vind = w.vind ? { ...w.vind } : null; if (this.vind) w.vind = null; /* stille til uværet kommer */
    this.skip = w.ting.filter(t => t.type === 'del' && t.dyn).sort((a, b) => b.kg - a.kg)[0]; this.last = w.ting.filter(t => t.merke === 'lodd'); this.hoyde = 0; this.x0 = this.skip.x; this.yf = this.skip.y;
  }
  get forskyvning() { const t = this.skip; return this.stille || this.svar || this.t0 ? [t.x - this.x0, t.y - this.yf] : [0, 0]; }
  get sank() { return (this.skip._sjo?.vaat || 0) > .96 || this.last.some(t => (t._sjo?.vaat || 0) > .5); }
  ro(dt = 1 / 60) { if (this.stille) return true; this.t += dt; this._steg(dt); if (this.t > 5) { this.stille = true; this.t0 = 1; this.t = 0; this.nr = 0; this.brudd = this.sist = null; this.a0 = this.skip.a; this.x0 = this.skip.x; this.yf = this.skip.y; } return this.stille; }
  // Bølgene vokser jevnt. f sier hvor mange ganger så hardt vinden tar, og bølgene er høye etter det
  // Alltid like lange steg, så det samme skipet får det samme svaret på alle maskiner
  uvaer(F, dt = 1 / 60) { this.rest = Math.min(.1, (this.rest || 0) + dt); while (this.rest > .99 / 60 && !this.svar) { this.rest -= 1 / 60; this._bolgesteg(F, 1 / 60); } return this.svar; }
  _bolgesteg(F, dt) {
    const { w, skip } = this, B = w.bredde; this.t += dt; const u = Math.min(1, this.t / VEKST); this.f = 1 + (F - 1) * u; w.hav.hoyde = this.hoyde = bolge(this.o, this.f) - .012 * B * (1 - myk(this.t / 1.5)); if (w.sjo) w.sjo.hoyde = w.hav.hoyde; if (this.vind) w.vind = { ...this.vind, fart: this.vind0 * Math.sqrt(this.f) * myk(this.t / 2) }; this._steg(dt);
    const vaat = !w.ting.includes(skip) || this.last.some(t => !w.ting.includes(t)) || this.sank, over = Math.abs(skip.a - this.a0) > 1.15; this._v = vaat || over ? (this._v || 0) + dt : 0;
    if (this._v > .35 && !this.falt) this.falt = { f: this.f, t: this.t, hoyde: this.hoyde, hva: over ? 'kantret' : 'vann' }; if (this.falt && this.t > this.falt.t + 2.2) this.svar = { holdt: false, f: this.falt.f, hoyde: this.falt.hoyde, hva: this.falt.hva }; else if (!this.falt && this.t > VEKST + ROLIG) this.svar = { holdt: true, f: F, hoyde: this.hoyde }; return this.svar;
  }
}

// Tegningen: vannflata innover mot fjellet, snittet av vannet foran, brygga og fyret
export class Fjord {
  constructor(dal) { const S = dal.tomter.filter(q => q.skip); this.dal = dal; this.x0 = dal.land + INN; this.x1 = S.length ? S.at(-1).x + S.at(-1).w / 2 + 2.4 : this.x0 + 12; this.fyr = this.x1 + 1.5; this.slutt = this.fyr + 1.5; }
  // Bakken: stranda i vest, bunnen, og skjæret fyret står på
  bakke(x) { const { x0, x1 } = this; return x < x0 ? null : x > x1 ? VANN + .5 * myk((x - x1) / .9) + .12 * Math.sin(x * 2.1) : BUNN + (VANN - BUNN) * Math.max(1 - myk((x - x0) / 2.6), myk((x - x1 + 2.2) / 2.2)); }
  // Vannflata akkurat her. Ved et skip i uvær er det skipets egen sjø som bestemmer
  flate(x, t) {
    const { dal } = this, storm = dal.status === 'uvaer' ? myk(dal.sno) : 0, a = .022 + .05 * storm; let y = VANN + a * (.6 * Math.sin(x * 1.9 - t * 1.5) + .4 * Math.sin(x * .83 - t * .9 + 1)) + a * .35 * Math.sin(x * 4.3 - t * 2.4), V = 0, s = 0; const kant = myk((x - this.x0 + .4) / 1.2) * myk((this.x1 - x + .4) / 1.2);
    for (const q of dal.tomter) if (q.skip && q.gang && q.hus?.w.sjo) { const v = myk((q.w / 2 + 1.6 - Math.abs(x - q.x)) / 1.6); if (v <= 0) continue; const S = q.hus.w.sjo, m = (q.a[0] + q.a[2]) / 2, B = q.hus.w.bredde; s += v * (S.hoydeVed(klem(m + q.fx + (x - q.x) / q.s, -.85 * B, .85 * B)) - S.y) * q.s; V += v; } if (V > 0) { const u = Math.min(1, V); y = y * (1 - u) + (VANN + s / V) * u; } return VANN + (y - VANN) * kant;
  }
  // Skipet ligger og vugger når det er stille
  vugg(q, t) { if (q.gang || q.brukt) return [0, 0]; const b = q.skrog * .5, l = this.flate(q.x - b, t), h = this.flate(q.x + b, t); return [(l + h) / 2 - VANN, (h - l) / (2 * b) * .8]; }
  synlig(va, vb) { return vb > this.x0 - 3; }

  // Bak skipene: flata innover, med nordlyset speilet
  bak(x, sk, k, t, lys, va, vb, mork) {
    const { x0, x1, dal } = this, [, Yv] = sk(0, VANN), [, Yh] = sk(0, VANN + .78), xa = sk(x0 - .2, 0)[0], xb = sk(x1 + .2, 0)[0], g = x.createLinearGradient(0, Yh, 0, Yv); if (lys) { g.addColorStop(0, '#c6d6db'); g.addColorStop(1, '#8fb3bf'); } else { g.addColorStop(0, '#141d26'); g.addColorStop(1, '#0c2430'); }
    x.save(); x.beginPath(); x.moveTo(xa, Yv + 2); x.bezierCurveTo(xa + .5 * k, Yv - .3 * k, xa + 1.1 * k, Yh, xa + 2.6 * k, Yh); x.lineTo(xb - 2.2 * k, Yh); x.bezierCurveTo(xb - .9 * k, Yh, xb - .4 * k, Yv - .3 * k, xb, Yv + 2); x.closePath(); x.fillStyle = g; x.fill(); x.clip();
    if (dal._nl && mork < 1) { x.globalAlpha = (lys ? .3 : .62) * (1 - mork); x.globalCompositeOperation = lys ? 'multiply' : 'lighter'; const n = 7, h = (Yv - Yh) / n; for (let i = 0; i < n; i++) { const d = 3 * Math.sin(t * 1.1 + i * 1.9) * (1 + i * .5); x.drawImage(dal._nl, 0, 52 - (i + 1) * 5.5, dal._nl.width, 5.5, -10 + d, Yh + i * h, dal.app.view.w + 20, h + 1); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    x.lineWidth = 1; for (let i = 0; i < 26; i++) { const u = ((i * .377) % 1) ** 1.3, Y = Yh + (Yv - Yh) * (.08 + .88 * u), X = xa + ((i * .618 + .02 * Math.sin(t * .4 + i)) % 1) * (xb - xa), l = (.25 + .9 * u) * k * (.6 + .4 * Math.sin(t * 1.3 + i * 2.2)); x.strokeStyle = lys ? `rgb(255 255 255 / ${.35 + .3 * u})` : `rgb(170 214 232 / ${.1 + .16 * u})`; x.beginPath(); x.moveTo(X - l, Y); x.lineTo(X + l, Y); x.stroke(); }
    // isflak langs land
    x.fillStyle = lys ? '#fdfefe' : '#aebac5'; for (let i = 0; i < 7; i++) { const X = i < 5 ? xa + (.7 + i * .62) * k : xb - (.9 + (i - 5) * .8) * k, u = .3 + ((i * .41) % .5), Y = Yh + (Yv - Yh) * u + Math.sin(t * .8 + i) * .8; x.globalAlpha = .9; x.beginPath(); x.ellipse(X, Y, (.16 + .2 * u) * k * (1 - .08 * i), .05 * k * (.6 + u), 0, 0, 7); x.fill(); } x.restore();
  }

  // Foran: snittet gjennom vannet. Det som er tørt inni skrogene, viskes ut, og skipene tegnes klart oppå, som på benken
  foran(x, sk, k, t, lys, va, vb, mork, T) {
    const { dal, x0, x1 } = this, V = dal.app.view, W = V.w, H = V.h, od = dal.app.od || 1, C = this.C ||= document.createElement('canvas'), pw = Math.round(W * od), ph = Math.round(H * od); if (C.width !== pw || C.height !== ph) { C.width = pw; C.height = ph; }
    const c = C.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, pw, ph); c.setTransform(od, 0, 0, od, 0, 0); const Xa = Math.max(-8, sk(x0 - 1, 0)[0]), Xb = Math.min(W + 8, sk(x1 + 1, 0)[0]); if (Xb > Xa) {
      const vx = X => V.cx + (X - W / 2) / k, Yv = sk(0, VANN)[1], rand = X => Math.max(sk(0, this.flate(vx(X), t))[1], -20), g = c.createLinearGradient(0, Yv - 4, 0, Yv + 2.2 * k); if (lys) { g.addColorStop(0, 'rgb(70 135 160 / .5)'); g.addColorStop(.3, 'rgb(48 112 140 / .68)'); g.addColorStop(1, 'rgb(24 78 108 / .9)'); } else { g.addColorStop(0, 'rgb(44 112 140 / .5)'); g.addColorStop(.28, 'rgb(20 66 92 / .8)'); g.addColorStop(1, 'rgb(7 24 38 / .96)'); }
      // bare der vannet står over bakken
      c.beginPath(); let n = 0; const P = []; for (let X = Xa; X <= Xb; X += 4) P.push([X, rand(X), sk(0, dal.bakke(vx(X)))[1]]); for (const [X, Y, b] of P) if (Y < b) n++ ? c.lineTo(X, Y) : c.moveTo(X, Y); for (const [X, Y, b] of [...P].reverse()) if (Y < b) c.lineTo(X, Math.min(H + 6, b + 1)); c.closePath(); c.fillStyle = g; c.fill();
      if (mork) { c.fillStyle = lys ? `rgb(120 140 152 / ${.2 * mork})` : `rgb(4 10 16 / ${.35 * mork})`; c.fill(); } c.strokeStyle = lys ? 'rgb(240 250 252 / .95)' : 'rgb(160 222 240 / .85)'; c.lineWidth = Math.max(1.4, .035 * k); c.lineJoin = 'round'; c.beginPath(); let paa = false; for (const [X, Y, b] of P) { if (Y >= b) { paa = false; continue; } paa ? c.lineTo(X, Y) : c.moveTo(X, Y); paa = true; } c.stroke(); c.strokeStyle = lys ? 'rgb(255 255 255 / .35)' : 'rgb(190 235 255 / .14)'; c.lineWidth = 1; c.beginPath(); paa = false; for (const [X, Y, b] of P) { if (Y + .12 * k >= b) { paa = false; continue; } const y = Y + .1 * k + 1.5 * Math.sin(X * .04 + t * 1.6); paa ? c.lineTo(X, y) : c.moveTo(X, y); paa = true; } c.stroke();
    }
    for (const q of dal.tomter) if (q.skip && q.f && q.bilde && q.x + q.w > va && q.x - q.w < vb) this._sted(c, sk, k, q, t, (s, B, Hb) => { if (!q.tort) return; const n = c.globalAlpha; c.globalCompositeOperation = 'destination-out'; c.globalAlpha = myk(q.vis); c.drawImage(q.tort, -B / 2, -Hb, B, Hb); c.globalCompositeOperation = 'source-over'; if (q.vaatt) c.drawImage(q.vaatt, -B / 2, -Hb, B, Hb); c.globalAlpha = n; });
    if (Xb > Xa) x.drawImage(C, 0, 0, W, H); this._brygge(x, sk, k, lys, t); this._fyr(x, sk, k, lys, t, mork);
    for (const q of dal.tomter) { if (!q.skip || q.x + q.w < va || q.x - q.w > vb) continue; if (!q.f) { this._boye(x, sk, k, q, t, T, lys); continue; } if (!q.bilde) continue; this._tau(x, sk, k, q, t, lys); this._sted(x, sk, k, q, t, (s, B, Hb) => { x.globalAlpha = myk(q.vis); x.drawImage(q.bilde, -B / 2, -Hb, B, Hb); x.globalAlpha = 1; }); if (dal.elver && q.ferdig && q.hus && !q.gang) { const s = k / 72, [X, Y] = sk(q.x, q.y); dal._elv(x, q, X - q.bilde.width * s / 2, Y + 30 * s + .16 * k - q.bilde.height * s, s, T, lys); } }
  }
  // Setter origo midt under bildet av skipet, vugget slik det ligger
  _sted(x, sk, k, q, t, tegn) { const [dy, a] = this.vugg(q, t), s = k / 72, [X, Y] = sk(q.x, q.y + dy + (q.fy || 0) * q.s), Yv = sk(0, VANN + dy)[1], B = q.bilde.width * s, Hb = q.bilde.height * s; x.save(); if (a) { x.translate(X, Yv); x.rotate(-a); x.translate(-X, -Yv); } x.translate(X, Y + 30 * s + .16 * k); tegn(s, B, Hb); x.restore(); }
  // Det som er tørt og det som er vått inni skroget, i samme utsnitt som bildet av skipet
  masker(q, B, H, X, lys) {
    const S = q.hus.w.sjo; q.vaatt = null; if (!S) return; const ny_ = n => { const c = q['_' + n] ||= document.createElement('canvas'); if (c.width !== B || c.height !== H) { c.width = B; c.height = H; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, B, H); return x; }, x = ny_('tort'), { dx, x0, y0, nx, ny } = S; q.tort = q._tort;
    // Sjøen vet hvor det er tørt, rute for rute. Rutene forstørres mykt, så kanten følger skroget
    const K = this._K ||= document.createElement('canvas'); if (K.width !== nx || K.height !== ny) { K.width = nx; K.height = ny; this._I = null; } const y = K.getContext('2d'), I = this._I ||= y.createImageData(nx, ny), D = S.tort(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) I.data[((ny - 1 - j) * nx + i) * 4 + 3] = 255 * klem((D[j * nx + i] - .5) * 1.9 + .5, 0, 1); y.putImageData(I, 0, 0); const [X0, Y0] = X(x0, y0 + ny * dx), [X1, Y1] = X(x0 + nx * dx, y0), maske = (x, op) => { x.globalCompositeOperation = op; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(K, X0, Y0, X1 - X0, Y1 - Y0); x.globalCompositeOperation = 'source-over'; }; maske(x, 'source-over');
    x.fillStyle = '#000'; for (const t of q.hus.w.ting) if (t.dyn && t.flate) { x.beginPath(); for (const r of q.hus.w.verdensflate(t)) { r.forEach((p, i) => { const s = X(p[0] + (t.vis?.x || 0), p[1] + (t.vis?.y || 0)); i ? x.lineTo(...s) : x.moveTo(...s); }); x.closePath(); } x.fill('evenodd'); }
    const V = S.rom.filter(C => !C.full && C.V > 0 && Number.isFinite(C.y)); if (V.length) { const z = ny_('vaatt'); q.vaatt = q._vaatt; z.fillStyle = lys ? 'rgb(48 112 140 / .62)' : 'rgb(40 110 140 / .7)'; for (const C of V) for (const [j, L] of S.flate(C)) { const a = y0 + j * dx, b = Math.min(C.y, a + dx); if (b > a) for (const [u, v] of L) { const p = X(x0 + u * dx, b), r = X(x0 + (v + 1) * dx, a); z.fillRect(p[0] - .3, p[1] - .3, r[0] - p[0] + .6, r[1] - p[1] + .6); } } maske(z, 'destination-in'); }
  }
  _tau(x, sk, k, q, t, lys) { if (q.gang && q.res && !q.res.holdt) return; const [dy] = this.vugg(q, t), a = sk(q.x - q.skrog * .5, VANN + .1 + dy + (q.fy || 0) * q.s), b = sk(q.x - q.skrog * .5 - 1.1, BUNN + .35); x.strokeStyle = lys ? 'rgb(60 66 72 / .55)' : 'rgb(190 206 216 / .4)'; x.lineWidth = Math.max(1, .025 * k); x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(a[0] - .2 * k, b[1] - .3 * k, ...b); x.stroke(); }
  // Ledig plass: en bøye, og et omriss av et skip som ikke er bygd ennå
  _boye(x, sk, k, q, t, T, lys) {
    const y = this.flate(q.x, t), [X, Y] = sk(q.x, y), s = .34 * k, a = Math.sin(t * 1.3 + q.x) * .1, valgt = q === this.dal.valgt; x.save(); x.strokeStyle = lys ? 'rgb(40 60 72 / .5)' : 'rgb(215 228 238 / .42)'; x.lineWidth = Math.max(1, .03 * k); x.setLineDash([.11 * k, .1 * k]); x.beginPath(); x.moveTo(X - 1.5 * k, Y - .5 * k); x.quadraticCurveTo(X - 1.15 * k, Y + .52 * k, X - .6 * k, Y + .55 * k); x.lineTo(X + .6 * k, Y + .55 * k); x.quadraticCurveTo(X + 1.15 * k, Y + .52 * k, X + 1.5 * k, Y - .5 * k); x.closePath(); x.stroke(); x.setLineDash([]);
    x.translate(X, Y); x.rotate(a); x.fillStyle = valgt || q === this.dal.neste ? T.na : '#d8402f'; x.beginPath(); x.moveTo(-.62 * s, .25 * s); x.quadraticCurveTo(0, .7 * s, .62 * s, .25 * s); x.lineTo(.2 * s, -1.1 * s); x.lineTo(-.2 * s, -1.1 * s); x.closePath(); x.fill(); x.fillStyle = '#f7f3ea'; x.fillRect(-.42 * s, -.42 * s, .84 * s, .3 * s); x.fillStyle = '#ffd27a'; x.beginPath(); x.arc(0, -1.28 * s, .2 * s * (1 + .15 * Math.sin(t * 3)), 0, 7); x.fill(); x.restore(); if (q === this.dal.neste) this.dal._pluss(x, ...sk(q.x, VANN + 1.45 + .06 * Math.sin(t * 2.2)), k, T, lys);
  }
  _brygge(x, sk, k, lys, t) {
    const a = this.x0 - 1.1, b = this.x0 + 2.5, y = .32, [X0, Y] = sk(a, y), [X1] = sk(b, y); if (X1 < -20 || X0 > this.dal.app.view.w + 20) return; const tre = lys ? '#8a6238' : '#5d452d', mork = lys ? '#6a4a2c' : '#382a1c'; x.fillStyle = mork; for (let u = a + .5; u < b; u += .78) { const p = sk(u, y), n = sk(u, Math.max(BUNN, this.dal.bakke(u)) - .05); x.fillRect(p[0] - .055 * k, p[1], .11 * k, n[1] - p[1]); }
    x.fillStyle = tre; x.fillRect(X0, Y - .02 * k, X1 - X0, .13 * k); x.fillStyle = lys ? '#fff' : '#d9e2ea'; x.beginPath(); x.roundRect(X0 - .03 * k, Y - .09 * k, X1 - X0 + .06 * k, .09 * k, .04 * k); x.fill(); // snø på dekket
    const [L, M] = sk(b - .22, y); x.strokeStyle = mork; x.lineWidth = Math.max(1.5, .06 * k); x.beginPath(); x.moveTo(L, M); x.lineTo(L, M - 1.25 * k); x.lineTo(L - .3 * k, M - 1.25 * k); x.stroke(); const gl = [L - .3 * k, M - 1.1 * k], r = 1.5 * k, g = x.createRadialGradient(...gl, 0, ...gl, r); g.addColorStop(0, `rgb(255 200 110 / ${lys ? .3 : .5 + .04 * Math.sin(t * 5)})`); g.addColorStop(1, 'rgb(255 200 110 / 0)'); x.fillStyle = g; x.fillRect(gl[0] - r, gl[1] - r, 2 * r, 2 * r); x.fillStyle = '#ffd98a'; x.beginPath(); x.roundRect(gl[0] - .08 * k, gl[1] - .12 * k, .16 * k, .22 * k, .04 * k); x.fill(); x.fillStyle = mork; x.fillRect(gl[0] - .1 * k, gl[1] - .16 * k, .2 * k, .06 * k);
  }
  _fyr(x, sk, k, lys, t, mork) {
    const [X, Y] = sk(this.fyr, this.dal.bakke(this.fyr) - .08); if (X < -9 * k || X > this.dal.app.view.w + 3 * k) return; const s = k * 1.25, topp = [X, Y - 3.02 * s];
    // strålen sveiper rundt: bred mot deg, smal når den peker til siden
    const v = t * .55, c = Math.cos(v), l = (6 + 5 * Math.abs(c)) * k, b = .16 + .1 * (1 - Math.abs(c)); if (!lys || mork) { x.save(); x.globalCompositeOperation = lys ? 'source-over' : 'lighter'; for (const d of [1, -1]) { const h = d * Math.sign(c || 1), g = x.createRadialGradient(...topp, 0, ...topp, l); g.addColorStop(0, `rgb(255 226 160 / ${(.1 + .34 * Math.abs(c)) * (d > 0 ? 1 : .25)})`); g.addColorStop(1, 'rgb(255 226 160 / 0)'); x.fillStyle = g; x.beginPath(); x.moveTo(...topp); x.lineTo(topp[0] + h * l * Math.cos(b), topp[1] - l * Math.sin(b) * .9); x.lineTo(topp[0] + h * l * Math.cos(b), topp[1] + l * Math.sin(b) * .9); x.closePath(); x.fill(); } x.restore(); }
    for (const [u, r] of [[-.72, .2], [-.44, .13], [.55, .17], [.86, .11]]) { x.fillStyle = lys ? '#8c9499' : '#39424d'; x.beginPath(); x.ellipse(X + u * s, Y + .02 * s, r * s, r * .72 * s, 0, 0, 7); x.fill(); x.fillStyle = lys ? '#fff' : '#d5dde5'; x.beginPath(); x.ellipse(X + u * s, Y - .02 * s, r * .92 * s, r * .66 * s, 0, Math.PI * 1.08, Math.PI * 1.92); x.fill(); } // steiner med snø på
    const br = y => (.36 - .13 * y / 2.6) * s, G_ = x.createLinearGradient(X - .4 * s, 0, X + .4 * s, 0); G_.addColorStop(0, lys ? '#fff' : '#d5dce2'); G_.addColorStop(1, lys ? '#cfd6d9' : '#69747f'); const R_ = x.createLinearGradient(X - .4 * s, 0, X + .4 * s, 0); R_.addColorStop(0, '#c8402f'); R_.addColorStop(1, '#7e2219'); for (let i = 0; i < 5; i++) { const a = .1 + i * .52, c = a + .52; x.fillStyle = i % 2 ? R_ : G_; x.beginPath(); x.moveTo(X - br(a), Y - a * s); x.lineTo(X - br(c), Y - c * s); x.lineTo(X + br(c), Y - c * s); x.lineTo(X + br(a), Y - a * s); x.closePath(); x.fill(); }
    x.fillStyle = '#20242a'; x.fillRect(X - .34 * s, Y - 2.77 * s, .68 * s, .07 * s); x.fillRect(X - .2 * s, Y - 3.22 * s, .4 * s, .05 * s); const g = x.createRadialGradient(...topp, 0, ...topp, .9 * s); g.addColorStop(0, `rgb(255 224 150 / ${lys ? .5 : .75})`); g.addColorStop(1, 'rgb(255 224 150 / 0)'); x.fillStyle = g; x.fillRect(X - s, topp[1] - s, 2 * s, 2 * s); x.fillStyle = '#ffe6a8'; x.fillRect(X - .16 * s, Y - 3.18 * s, .32 * s, .42 * s); x.strokeStyle = '#20242a'; x.lineWidth = Math.max(1, .03 * s); x.beginPath(); for (const u of [-.16, 0, .16]) { x.moveTo(X + u * s, Y - 3.18 * s); x.lineTo(X + u * s, Y - 2.76 * s); } x.stroke(); x.fillStyle = '#a5321f'; x.beginPath(); x.moveTo(X - .24 * s, Y - 3.2 * s); x.quadraticCurveTo(X, Y - 3.62 * s, X + .24 * s, Y - 3.2 * s); x.closePath(); x.fill();
  }
}
