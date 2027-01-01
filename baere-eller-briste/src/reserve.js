// Reserver, så appen alltid går: en enkel tegner uten WebGL, små bilder av en scene, og tomme utgaver av det som er valgfritt.
import { skala, slipper } from './optics.js';
import { FARGE as MANNFARGE, tegn as tegnMenn } from './mann.js';
import { utnyttelse } from './materials.js';
import { principal } from './fem.js';

const rgb = c => `rgb(${c.map(v => Math.round(255 * Math.max(0, Math.min(1, v)))).join()})`, sti = (x, f) => { x.beginPath(); for (const r of f) { r.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); } };

// Samme grensesnitt som Render, men flate farger per trekant på et vanlig lerret
export class Reserve {
  constructor(canvas) { this.canvas = canvas; this.x = canvas.getContext('2d'); if (!this.x) throw new Error('Nettleseren kan ikke tegne her.'); this.glimt = []; }
  draw(w, v, o = {}) {
    const { x, canvas: c } = this, d = v.dpr || 1, B = Math.round(v.w * d), H = Math.round(v.h * d); if (c.width !== B || c.height !== H) { c.width = B; c.height = H; } const L = slipper(o.filter ?? 0), lys = L > .3, k = v.k;
    x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = rgb([.05 + .91 * L, .043 + .9 * L, .036 + .88 * L]); x.fillRect(0, 0, v.w, v.h); const s = 10 ** -Math.floor(Math.log10(k / 9)); x.strokeStyle = lys ? 'rgba(60,40,10,.10)' : 'rgba(255,225,170,.06)'; x.lineWidth = 1; x.beginPath();
    for (let a = Math.ceil((v.cx - v.w / 2 / k) / s) * s; a < v.cx + v.w / 2 / k; a += s) { const X = v.w / 2 + (a - v.cx) * k; x.moveTo(X, 0); x.lineTo(X, v.h); } for (let a = Math.ceil((v.cy - v.h / 2 / k) / s) * s; a < v.cy + v.h / 2 / k; a += s) { const Y = v.h / 2 - (a - v.cy) * k; x.moveTo(0, Y); x.lineTo(v.w, Y); } if (!o.utenruter) x.stroke(); /* vinternatta har ingen ruter */
    for (const t of w.ting) {
      x.save(); const f = t.vis || { x: 0, y: 0, a: 0 }; x.translate(v.w / 2 + (t.x + f.x - v.cx) * k, v.h / 2 - (t.y + f.y - v.cy) * k); x.scale(k, -k); x.rotate(t.a + f.a);
      if (t.fem && t.s) {
        const { el, ne, x: X, y: Y } = t.fem, g = t.ganger ?? 1, u = t.u, m = t.mat; for (let e = 0; e < ne; e++) { const [a, b, q] = [el[6 * e], el[6 * e + 1], el[6 * e + 2]], S = [0, 1, 2].map(i => (t.s[3 * a + i] + t.s[3 * b + i] + t.s[3 * q + i]) / 3), P = principal(...S); x.fillStyle = rgb(skala(o.visning === 'strekk' ? (P[0] > -P[1] ? P[0] / m.ft : P[1] / m.fc) : o.visning === 'bruk' ? utnyttelse(m, ...S) : (P[0] - P[1]) / (m.fy || m.ft), o, m.orden)); x.beginPath(); for (const n of [a, b, q]) x.lineTo(X[n] + g * u[2 * n], Y[n] + g * u[2 * n + 1]); x.closePath(); x.fill(); }
        x.lineWidth = 1.2 / k; x.strokeStyle = lys ? '#3b342a' : '#cfc4b0'; x.beginPath(); const E = t.fem.edges; for (let i = 0; i < E.length; i += 3) { const p = n => [X[n] + g * u[2 * n], Y[n] + g * u[2 * n + 1]]; x.moveTo(...p(E[i])); x.lineTo(...p(E[i + 2])); } x.stroke();
      } else { sti(x, t.flate); x.fillStyle = t.type === 'fast' ? (lys ? '#55514a' : '#3a3733') : t.type === 'hjul' ? '#222' : '#c89338'; x.fill('evenodd'); x.lineWidth = 1.2 / k; x.strokeStyle = lys ? '#222' : '#8b8272'; x.stroke(); }
      x.restore();
    }
    const S = p => [v.w / 2 + (p[0] - v.cx) * k, v.h / 2 - (p[1] - v.cy) * k]; x.strokeStyle = '#a8894f'; x.lineWidth = 2; for (const l of w.ledd) { x.beginPath(); if (l.type === 'tau') { if (!l.p) continue; x.moveTo(...S(l.p)); x.lineTo(...S(l.q)); } else x.arc(...S([l.x, l.y]), l.type === 'feste' ? 8 : 5, 0, 7); x.stroke(); }
    if (w.grip) { x.strokeStyle = '#ffb21a'; x.beginPath(); x.moveTo(...S([w.grip.x, w.grip.y])); x.lineTo(...S([w.grip.px, w.grip.py])); x.stroke(); }
  }
  flash() {} dispose() {}
  legend(c, o = {}) { const x = c.getContext('2d'), n = c.height; for (let i = 0; i < n; i++) { const v = 1 - (i + .5) / n; x.fillStyle = rgb(skala(o.visning === 'strekk' ? v * 2 - 1 : v, o, o.orden || 6)); x.fillRect(0, i, c.width, 1); } }
}

// Et lite bilde av en verden: rene flater, som en teknisk tegning
export function mini(c, w, { ramme, lys = false, sone = null } = {}) {
  const x = c.getContext('2d'), B = c.width, H = c.height, r = ramme || [-w.bredde / 2, -w.bredde * .1, w.bredde / 2, w.bredde * .5], k = Math.min(B * .86 / (r[2] - r[0]), H * .8 / (r[3] - r[1])), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, B, H);
  const X = (a, b) => [B / 2 + (a - cx) * k, H / 2 - (b - cy) * k], e = B / 160; x.lineJoin = 'round';
  if (sone) { const [a, b] = X(sone[0], sone[3]), [q, s] = X(sone[2], sone[1]); x.setLineDash([3 * e, 3 * e]); x.lineWidth = e; x.strokeStyle = lys ? 'rgba(40,30,10,.3)' : 'rgba(255,230,190,.28)'; x.strokeRect(a, b, q - a, s - b); x.setLineDash([]); }
  for (const t of w.ting) { x.beginPath(); for (const ring of w.verdensflate(t)) { ring.forEach((p, i) => { const q = X(...p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); } const del = t.type === 'del'; x.fillStyle = t.mat?.id === 'leke' ? MANNFARGE[t.merke] : t.type === 'fast' ? (lys ? '#8b867d' : '#4a453e') : del ? (lys ? 'rgba(120,150,165,.35)' : 'rgba(210,228,235,.22)') : t.type === 'hjul' ? (lys ? '#2a2722' : '#8d8474') : '#d09a3a'; x.fill('evenodd'); if (del && t.mat?.id !== 'leke') { x.lineWidth = 1.1 * e; x.strokeStyle = lys ? '#43535c' : '#cfe0e6'; x.stroke(); } }
  x.strokeStyle = lys ? '#7a5d22' : '#c8a35c'; x.lineWidth = 1.4 * e; for (const l of w.ledd) { x.beginPath(); if (l.type === 'tau') { x.moveTo(...X(...w._ver(l.a, l.la))); x.lineTo(...X(...w._ver(l.b, l.lb))); } else if (!l.lite) x.arc(...X(l.x, l.y), 2.2 * e, 0, 7); x.stroke(); }
  tegnMenn(x, w, X, k, true);
}

// ---------- tomme utgaver ----------
export class TomLyd { start() {} hendelse() {} klikk() {} bilde() {} set paa(v) {} get paa() { return false; } set volum(v) {} get volum() { return 0; } }
export function tomtLager() {
  const m = new Map(), les = k => { try { const v = localStorage.getItem('beb:' + k); return v ? JSON.parse(v) : null; } catch { return m.get(k) ?? null; } }, skriv = (k, v) => { m.set(k, v); try { localStorage.setItem('beb:' + k, JSON.stringify(v)); } catch { /* bare i minnet */ } };
  return { meg: null, delt: false, hent: async k => les(k), sett: async (k, v) => skriv(k, v), byggverk: async () => (les('bygg') || []).map(({ scene, ...r }) => r), hentBygg: async i => (les('bygg') || []).find(b => b.id === i) || null, slettBygg: async i => skriv('bygg', (les('bygg') || []).filter(b => b.id !== i)), lagreBygg: async b => { const id = 'b' + Date.now().toString(36); skriv('bygg', [{ id, tid: Date.now(), ...b }, ...(les('bygg') || [])]); return id; }, oppdrag: async () => [], delOppdrag: async () => null, hentOppdrag: async () => null, toppliste: async () => [], meldInn: async () => {} };
}
const ORD = { strekk: ['strekk', 'dro materialet fra hverandre'], trykk: ['trykk', 'knuste materialet'], flyt: ['flyt', 'fikk stålet til å gi etter'] };
export const tomHjelper = () => ({ klar: false, forklar: async h => { const g = h.grunn || {}, M = Math.abs(g.M || 0), o = ORD[g.slag] || ORD.strekk; return { kort: `Kreftene ${o[1]} her. ${M ? 'Bøyningen er størst der armen er lengst.' : ''}`, lang: '' }; }, lagOppdrag: async () => null, tips: async o => o?.hint?.[0] || '' });
