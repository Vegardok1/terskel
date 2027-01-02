// Filmen av paraden: samme bro, samme gjester og samme statikk en gang til, klippet som en kort film på høykant.
// Først tegnes broen, så kommer de som klarte det i raske klipp, og til slutt den som ble for tung, i full lengde.
import { Paraden } from './paradevis.js';
import { Parade, GJESTER, BRED, lengde } from './parade.js';
import { H } from './tur.js';
import { h } from './ui.js';
export const W = 360, HO = 640, SKALA = 2;
const klem = (v, a, b) => (v < a ? a : v > b ? b : v), myk = u => (u = klem(u, 0, 1)) * u * (3 - 2 * u), SKRIFT = '"Schibsted Grotesk", sans-serif';

// En egen, liten skjerm til filmen. Den lagrer ingenting
export function skjermfor(app, innst) { const egen = value => ({ value, writable: true, configurable: true }); return Object.create(app, { view: egen({ w: W, h: HO, cx: 0, cy: 0, k: 1 }), ui: egen({}), ro: egen(false), innst: egen(innst), settInnst: egen(() => {}), rordBilde: egen(() => {}), _flyttet: egen(false) }); }
// Spillet på en egen, liten skjerm. Det lagrer ingenting, og har verken knapper eller kort
export class Film extends Paraden {
  constructor(app, sted, streker, siste) {
    super(skjermfor(app, { parade: { sted, n: 9 } })); this.alle_ = streker; this.siste = siste; this.akt = 'tegner'; this.ta = 0; this.i = -1; this.L = streker.map(P => klem(lengde(P) * .26, .28, .95)); const sum = this.L.reduce((a, b) => a + b, 0); if (sum > 3) this.L = this.L.map(l => l * 3 / sum); this.nr_ = 0; this.ferdig = false; this._stilling(0);
  }
  _kort() {} _topp() {} lagre() {}
  _stilling(n) { const s = this.status; this.ny(this.alle_.slice(0, n).map(P => P.map(p => [...p]))); this.status = s || 'klar'; for (const t of this.T.deler || []) t.fodt_ = this.t; }
  steg(dt) {
    dt = Math.min(dt, .05); this.ta += dt; const u = this.ta; if (this.akt === 'tegner') {
      let a = .5; for (let j = 0; j < this.nr_; j++) a += this.L[j] + .12; const P = this.alle_[this.nr_]; if (!P) { if (u > a + .35) { this.T.start(); this.status = 'gaar'; this.app.lyd.klikk('klar'); this._neste(); } } else { const q = (u - a) / this.L[this.nr_]; if (q >= 1) { this.strek = null; this.nr_++; this._stilling(this.nr_); this.app.lyd.klikk('sett'); for (const p of P) this._gnist(p[0], p[1], 1); } else if (q > 0) { this.strek = { P: del(P, myk(q)), pris: 0, t: 0 }; if ((this._tk = (this._tk || 0) + 1) % 4 === 0) this.app.lyd.klikk('tegn'); } }
    } else if (this.akt === 'klipp' && u > this.klipp) this._neste(); else if (this.akt === 'siste' && this.status === 'slutt' && this.t - this._ferdig > (this.T.alle ? 2.2 : .7)) { this.akt = 'slutt'; this.ta = 0; } else if (this.akt === 'slutt' && u > 2.8) this.ferdig = true;
    super.steg(dt);
  }
  // Neste klipp: gjesten står alt midt på broen når vi klipper inn
  _neste() {
    const { T } = this, i = ++this.i, d = GJESTER[i], siste = i >= this.siste; this.ta = 0; this.akt = siste ? 'siste' : 'klipp'; this.klipp = this.siste > 6 ? .4 : .5; T.gjester = []; T.nye_ = []; T.antall = i; T._inn(i); T.nye_ = []; const g = T.gjester[0], x = siste ? T.xa - (.7 + d.lang / 2) * H : -d.fart * this.klipp * .55 * H, dy = (this.sted.dy || 0) * H * klem((x - T.xa) / (T.xb - T.xa), 0, 1); g.x = x; for (const f of g.fot) f.y = T._dekk(x + f.f * H, dy + .1 * H, .6)?.y ?? dy; g.y = g.fot.reduce((a, f) => a + f.y, 0) / g.fot.length; this._steg = {}; this._tone(Math.min(9, i)); this.navn = { s: d.navn, t: this.t }; this.brist = null;
  }
  get andel() { return this.akt === 'slutt' ? klem(.9 + this.ta / 28, 0, 1) : Math.min(.9, this.t / (3.4 + this.siste * (this.siste > 6 ? .4 : .5) + 8)); }
  _si() {} // navnene skrives større i filmen
  _tavle(x, B, Hs, t) { if (this.akt === 'tegner' || this.akt === 'slutt') return; super._tavle(x, B, Hs, t); const n = this.navn; if (!n) return; const v = this.t - n.t, a = this.akt === 'siste' ? klem((2 - v) * 2, 0, 1) : 1; if (a <= 0) return; skriv(x, n.s, W / 2, 214, 34 * (1 + .18 * (1 - myk(v * 9))), { a, farge: '#ffe2a0' }); }
  _blekk() {} _hint() {} _merke() {}
  bilde(x) {
    const V = this.app.view; x.setTransform(SKALA, 0, 0, SKALA, 0, 0); this.tegn(x, (a, b) => [W / 2 + (a - V.cx) * V.k, HO / 2 - (b - V.cy) * V.k], V.k); const u = this.ta, { T } = this; if (this.akt === 'tegner') { const a = klem(u * 4, 0, 1); skriv(x, 'Hvor mye', W / 2, 92, 40, { a }); skriv(x, 'tåler broen min?', W / 2, 134, 40, { a }); }
    if (this.akt === 'slutt') { const a = myk(u * 3), d = GJESTER[T.falt], n = T.antall, g = x.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, `rgb(5 9 22 / ${.86 * a})`); g.addColorStop(.7, `rgb(5 9 22 / ${.7 * a})`); g.addColorStop(1, 'rgb(5 9 22 / 0)'); x.fillStyle = g; x.fillRect(0, 0, W, 330); const s = T.alle ? ['Alle kom over!', 'Til og med månen.'] : [`${d.navn} ${T.hvorfor === 'hull' ? 'falt gjennom.' : T.hvorfor === 'sperret' ? 'kom ikke videre.' : 'ble for tung.'}`, n ? `${GJESTER[n - 1].navn} kom over.` : 'Ingen kom over.']; skriv(x, s[0], W / 2, 104, 36, { a, farge: '#fff' }); skriv(x, s[1], W / 2, 140, 21, { a, tung: 600 }); skriv(x, `${n} av ${GJESTER.length}`, W / 2, 204, 50, { a: myk((u - .35) * 3), farge: '#ffcf5a' }); skriv(x, 'Hvem kommer over din?', W / 2, 242, 21, { a: myk((u - .8) * 3), tung: 600 }); }
    skriv(x, 'Bære eller briste', W / 2, HO - 26, 19, { a: .92 });
  }
}
export function skriv(x, s, X, Y, px, { a = 1, farge = '#fff', tung = 800 } = {}) { if (a <= 0) return; x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `${tung} ${px}px ${SKRIFT}`; const b = x.measureText(s).width; if (b > W - 28) x.font = `${tung} ${px * (W - 28) / b}px ${SKRIFT}`; x.shadowColor = 'rgb(3 7 20 / .75)'; x.shadowBlur = 16; x.shadowOffsetY = 2; x.fillStyle = farge; x.fillText(s, X, Y); x.restore(); }
export function del(P, u) { let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); let m = L * u; const Q = [[...P[0], BRED]]; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), v = l ? Math.min(1, m / l) : 1; Q.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * v, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * v, BRED]); m -= l; if (m <= 0) break; } return Q; }

const TYPER = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
// Viser filmen over spillet og tar den opp mens den går
export function visFilm(par) { const { T } = par, streker = par.lager || T.streker; return filmvindu(par, new Film(par.app, par.nr, streker.map(P => P.map(p => [...p])), T.alle ? GJESTER.length - 1 : T.falt ?? 0), 'broen', 'Film av broen'); }
export function filmvindu(par, F, filnavn, tittel) {
  const { app } = par, c = h('canvas', { width: W * SKALA, height: HO * SKALA, role: 'img', 'aria-label': tittel }), x = c.getContext('2d'), lagre = h('button.hoved', { disabled: true }, 'Lager filmen …'), strek = h('i'), melding = h('p', { role: 'status' }), E = h('div.paradefilm', { role: 'dialog', 'aria-label': tittel }, h('div.filmramme', {}, c, h('div.filmtid', {}, strek)), melding, h('div.knapper', {}, h('button.vanlig', { onclick: () => S.lukk() }, 'Tilbake'), lagre));
  const S = { F, E, aapen: true, blob: null, lukk() { if (!this.aapen) return; this.aapen = false; stopp(); E.remove(); par.film = null; par.kort?.querySelector('.film')?.focus({ preventScroll: true }); app.rordBilde(600); } };
  const type = TYPER.find(t => globalThis.MediaRecorder?.isTypeSupported?.(t)), kan = !!type && !!c.captureStream; let R = null, D = null, ferdig = null; const B = [];
  if (kan) try { const st = c.captureStream(30), A = app.lyd.ctx; D = A?.createMediaStreamDestination?.() || null; if (D && app.lyd.master) { app.lyd.master.connect(D); for (const t of D.stream.getAudioTracks()) st.addTrack(t); } R = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 6e6 }); ferdig = new Promise(r => { R.onstop = R.onerror = r; }); R.ondataavailable = e => e.data.size && B.push(e.data); } catch { R = null; }
  const stopp = () => { if (R && R.state !== 'inactive') R.stop(); if (D) { try { app.lyd.master?.disconnect(D); } catch { /* alt koblet fra */ } D = null; } }, navn = `${filnavn}.${type?.includes('mp4') ? 'mp4' : 'webm'}`; let sist = 0;
  const slutt = async () => { strek.style.scale = '1 1'; stopp(); await ferdig; if (!S.aapen) return; if (!R || !B.length) { lagre.textContent = 'Kan ikke lagres her'; melding.textContent = 'Nettleseren kan ikke lage film. Ta opp skjermen i stedet.'; return; } S.blob = new Blob(B, { type: type.split(';')[0] }); lagre.disabled = false; lagre.textContent = 'Lagre filmen'; lagre.onclick = async () => { melding.textContent = await app.lastNed(S.blob, navn) ? 'Lagret. Send den til noen.' : 'Filmen ble ikke lagret.'; }; lagre.focus({ preventScroll: true }); };
  const bilde = ts => { if (!S.aapen) return; const dt = sist ? Math.min(.1, (ts - sist) / 1000) : 1 / 60; sist = ts; F.steg(dt); F.bilde(x); strek.style.scale = `${F.andel} 1`; if (F.ferdig) { S.vist = true; slutt(); return; } requestAnimationFrame(bilde); };
  par.film = S; app.ui.hengB?.append(E); F.steg(.001); F.bilde(x); try { R?.start(500); } catch { R = null; } requestAnimationFrame(bilde); return S;
}
