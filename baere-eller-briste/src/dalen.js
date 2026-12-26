// Dalen: alt du har klart, står i samme dal. Her er det som må regnes ut: hvilke oppdrag som hører hjemme der,
// hvordan hvert byggverk settes på plass, og uværet som gjør alt tyngre til noe gir etter. Tegningen er i dalenvis.js.
import pl from '../lib/planck.js';
import { erLodd } from './world.js';

// Det som skal stå og bære noe, hører hjemme i en dal. Det som ringer, flyter eller kastes, gjør ikke det
const UTE = new Set(['egget', 'stotfangeren', 'glasset', 'krasjtesten']);
export const iDalen = o => !UTE.has(o.id) && !o.poeng && !o.scene.hav && !o.scene.vind && !(o.scene.ledd || []).some(l => l.fart) && o.mal.some(m => ['hold', 'last', 'fram'].includes(m.type));
export const terning = fro => { let s = (fro >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const dagsnr = (d = new Date()) => d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate();

// Dagens uvær: likt for alle. Snøen gjør alt så mange ganger så tungt
const NAVN = ['Kram snø fra vest', 'Snø og sludd', 'Tung nysnø', 'Tre døgn med snø', 'Våt snø', 'Det laver ned'];
export function uvaer(dag = dagsnr()) { const r = terning(dag * 7919); r(); return { dag, F: +(1.3 + Math.floor(r() * 13) * .1).toFixed(1), navn: NAVN[Math.floor(r() * NAVN.length)] }; }

export const RAMPE = 4.2, RO = 2.6; // sekunder: så lenge vokser snøen, og så lenge står alt i fred først
export class Hus {
  constructor(M, o, egne, gulv = null) { // gulv: hvor høyt snøen ligger, så det som faller, blir liggende og synes
    this.o = o; const w = this.w = M.bygg(o, egne || {}), B = w.bredde; if (gulv !== null) this.gulv = w.add({ type: 'fast', flate: [[[-2 * B, gulv - .2 * B], [2 * B, gulv - .2 * B], [2 * B, gulv], [-2 * B, gulv]]], mu: .8 }); w.skjelv = null; w.skjelvplan = null; this.runde = new M.Runde(o, w); this.f = 1; this.svar = null; this.t = 0; this.stille = false; this.g0 = w.g; this.presser = w.ting.filter(t => t.type === 'presse').map(t => ({ t, N: t.maks })); this.bil = w.ting.find(t => t.type === 'kasse') || null; this.merker = new Set(o.mal.filter(m => m.type === 'hold').map(m => m.merke)); this.brudd = null; this.nr = 0;
  }
  get lodd() { return this.w.ting.filter(t => this.merker.has(t.merke) && (erLodd(t) || t.dyn)); }
  _steg(dt) { this.w.step(dt); for (const h of this.w.drain()) { if (h.type === 'brudd') { this.nr++; this.brudd ||= { f: this.f, t: this.t }; this.sist = { f: this.f, t: this.t }; } this.lyder?.(h); } }
  // Alt settes på plass og faller til ro. Bilen stopper midt på brua. Gir true når det står stille
  ro(dt = 1 / 60) {
    if (this.stille) return true; this.t += dt; const { bil, w } = this; if (bil && !this.stopp && bil.x * Math.sign(bil.fart || 1) > -.08 * w.bredde) { this.stopp = this.t; for (const q of bil.hjul) q.akse.setMotorSpeed(0); } /* bremsene på */ this._steg(dt);
    if (bil ? this.t > 30 || (this.stopp && this.t > this.stopp + 1.6) : this.t > RO && (this.t > 14 || this.presser.every(p => p.t.F >= p.N * .999))) { this.stille = true; this.t = 0; this.nr = 0; this.brudd = this.sist = null; this.y0 = this.lodd.map(t => [t, t.y, t.x]); this.by0 = bil?.y; } return this.stille;
  }
  // Snøen legger seg: tyngden vokser jevnt fra 1 til F. svar: { holdt, f, brudd }
  uvaer(F, dt = 1 / 60) {
    if (this.svar) return this.svar; const { w } = this; this.t += dt; this.f = Math.min(F, 1 + (F - 1) * Math.min(1, this.t / RAMPE)); w.g = this.g0 * this.f; w.pw.setGravity(pl.Vec2(0, -w.g * w.S)); for (const t of w.ting) if (t.dyn) t.pb.setAwake(true); /* det som sover, kjenner ikke at tyngden endrer seg */ for (const p of this.presser) { p.t.maks = p.N * this.f; p.t.rate = Math.max(p.t.rate, 4 * p.N); } /* pressa skal følge snøen, ikke henge etter */ this._steg(dt);
    const B = w.bredde, nede = this.y0.some(([t, y, x]) => !w.ting.includes(t) || y - t.y > .035 * B || Math.abs(t.x - x) > .09 * B) || (this.bil && this.by0 - this.bil.y > .03 * B) || (this.presser.length && this.sist && this.t - this.sist.t > .7); // pressa faller ikke, så der er det sprekken som avgjør
    if (nede && !this.falt) this.falt = { f: this.sist && this.t - this.sist.t < 1.6 ? this.sist.f : this.f, t: this.t }; if (this.falt && this.t > this.falt.t + 1.5) this.svar = { holdt: false, f: this.falt.f, brudd: !!this.brudd }; else if (!this.falt && this.t > RAMPE + .9) this.svar = { holdt: true, f: F, brudd: !!this.brudd }; return this.svar;
  }
}
