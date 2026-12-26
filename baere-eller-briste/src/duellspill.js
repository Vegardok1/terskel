// Duellen på skjermen: hvem sin tur det er, klokka, maskinen som bygger, og dommen. Reglene og brettene ligger i duell.js.
import { brett, maskin, Kamp, REKKE, BRETT, SIDER, egne } from './duell.js';
import { translate } from './geom.js';
import { vekt } from './tall.js';

export const FARGE = { mork: ['#ffb21a', '#7db7ff'], lys: ['#9a5b00', '#1d5fa8'] }, NIVAA = ['Lærlingen', 'Svennen', 'Mesteren', 'Ingeniøren', 'Vidunderet'];
const pst = a => `${Math.round(a * 100)} %`;

export class Duell {
  // o = { navn: [venstre, høyre], mot: 'venn' eller 'maskin', sek, nivaa }
  constructor(app, o) { this.app = app; this._mat = app.mat; /* fri benk skal ikke arve glasset */ Object.assign(this, { sek: 45, nivaa: 1, mot: 'venn' }, o); this.poeng = [0, 0]; this.nr = 0; this.runder = []; this.fro = (Math.random() * 1e9) | 0; const n = app.innst.duellbrett || 0; this.brett = [0, 1, 2].map(i => REKKE[(n + i) % REKKE.length]); if (this.mot !== 'kode') app.settInnst({ duellbrett: (n + 3) % REKKE.length }); /* tre av fem, og nye neste gang */ this._tikk = setInterval(() => this.tikk(), 100); }
  av() { const { app } = this; if (this._mat && app.mat !== this._mat) app.mat = this._mat; clearInterval(this._tikk); clearTimeout(this._mt); this.borte = true; }
  get antall() { return this.mot === 'kode' ? 1 : this.brett.length; }
  get maskinsin() { return this.mot !== 'venn' && this.side === 1; }
  verdi(v) { return this.o.prove === 'skjelv' ? pst(v) : vekt(v); }

  start() {
    const { app } = this; const M = this.motstand; this.id = M ? M.id : this.brett[this.nr % this.brett.length]; this.frobrett = M ? M.fro : this.fro + this.nr * 7919; const b = brett(this.id, this.frobrett); this.o = b.o; this.soner = b.soner; this.P = b.P; this.K = null; this.steg_ = 0; this.fase = 'klar'; this.rekke = this.mot !== 'venn' || this.nr % 2 === 0 ? [0, 1] : [1, 0]; this.side = this.rekke[0]; this.o.sone = this.soner[this.side];
    app.ui.duellB?.remove(); app.ui.duellB = null; app._duellen = this; app.startOppdrag(this.o, { fra: 'duell', tom: true }); app._duellen = null; for (const v of ['strek', 'frihand', 'bue']) app.settBredde(v, BRETT[this.id].strek); app.velgVerktoy(this.id === 'lenke' ? 'frihand' : 'strek', true); this._tur();
  }
  _tur() {
    const { app } = this, w = app.S.w; this.side = this.rekke[this.steg_]; this.o.sone = this.soner[this.side]; for (const t of w.ting) if (t.type === 'del') t.laast = t.mat.skjult || (t.x < 0 ? 0 : 1) !== this.side ? 1 : 0; app.S.fortid = []; app.S.framtid = []; app.valgt = null; this.fase = 'klar'; this.igjen = this.sek * 1000; this._sperr = performance.now() + (this.steg_ ? 700 : 0); app.utgave++;
    const n = this.navn[this.side], B = BRETT[this.id];
    if (this.maskinsin) { this.fase = 'maskin'; app.ui.visKort({ slag: 'info', tittel: this.motstand ? `Her er ${B.ting} til ${n}.` : `${n} bygger.`, tekst: this.motstand ? '' : 'Se hva den finner på.', tid: 4000 }); this._maskin(); }
    else app.ui.visKort({ slag: 'info duell', tittel: `${this.steg_ ? `Bytt plass. ${n} sin tur` : `${B.navn}. ${n} begynner`}.`, tekst: `${this.motstand ? `${this.navn[1]} holdt ${this.verdi(this.motstand.verdi)}. Slår du det? ` : ''}${this.steg_ ? '' : B.tekst + ' '}Bygg i den stiplede ruta. Klokka går når du tegner første strek.` });
    this._naer(true); app.ui.oppdater(); app.rordBilde(400);
  }
  // På en smal skjerm ser du bare din egen side mens du bygger
  _naer(paa) { const { app } = this; if (!app.smal) return; const z = this.soner[this.side]; app.ramme = paa ? [z[0] - .03, z[1] - .06, z[2] + .03, z[3] + .06] : [-.8, -.36, .8, .36]; app._flyttet = false; app.tilpass(true); }
  // Første trykk på brettet setter klokka i gang
  ned() { if (performance.now() < (this._sperr || 0) || this.fase === 'maskin' || this.fase === 'dom') return false; if (this.fase === 'klar') { this.fase = 'bygger'; this._sist = performance.now(); this.app.ui.visKort(null); this.app.ui.oppdater(); } return true; }
  knapp() { if (this.fase === 'klar') this.ned(); else if (this.fase === 'bygger') this.ferdig(); else if (this.fase === 'prove') { const { app } = this; if (app.modus === 'gar') app.pause(); else app.slipp(); } }
  get knappetekst() { return this.fase === 'klar' ? (this.app.smal ? 'Start' : 'Start klokka') : this.fase === 'bygger' ? 'Ferdig' : null; }

  tikk() {
    const { app } = this; if (this.borte || app.duell !== this) return; const n = performance.now(), dt = n - (this._sist || n); this._sist = n; if (this.fase !== 'bygger') return; if (!app.stans && !document.hidden) this.igjen -= dt; const s = Math.ceil(this.igjen / 1000); if (s !== this._s && s <= 5 && s > 0) app.lyd.klikk('sett'); this._s = s;
    if (this.igjen <= 0 && (!app.v.a || this.igjen < -2500)) { app.v.avbryt(); this.ferdig(); } else app.ui.visDuell(this);
  }
  ferdig() {
    if (this.fase !== 'bygger' && this.fase !== 'maskin') return; const { app } = this; app.v.avbryt(); app.lyd.klikk('kutt'); this.igjen = 0; this.steg_++; if (this.steg_ < 2) { this._tur(); return; }
    this.fase = 'vent'; this.o.sone = null; this._naer(false); app.S.fortid = []; app.S.framtid = []; app.ui.visKort({ slag: 'info', tittel: { skjelv: 'Bakken begynner å riste.', kule: 'Nå kommer kulene.' }[this.o.prove] || 'Lasten blir tyngre.', tekst: this.o.prove === 'kule' ? 'Den som mister egget først, har tapt.' : 'Den som mister lasten først, har tapt.', tid: 3000 }); app.ui.oppdater(); this._mt = setTimeout(() => this._prov(), app.ro ? 400 : 1100);
  }
  _maskin() {
    const { app } = this, F = this.motstand ? this.motstand.flater : maskin(this.id, this.P, this.nivaa, this.side), tak = this.o.maksKg * 1.0005; let i = 0; const ett = () => { if (this.borte || this.fase !== 'maskin') return; if (i < F.length) { const f = F[i++]; app.S.husk(); app.S.leggTil(f, { mat: this.o.mat[0], sone: this.o.sone, egen: !!this.motstand }); if (app.S.w.masse() > tak) app.S.angre(); /* ingen får bygge med mer enn den andre, heller ikke i en kode */ app.endret('sett'); app.S.fortid = []; this._mt = setTimeout(ett, app.ro ? 250 : 620); } else this._mt = setTimeout(() => this.ferdig(), 500); }; this._mt = setTimeout(ett, app.ro ? 300 : 1000);
  }
  _prov() { if (this.borte) return; const { app } = this; this.fase = 'prove'; for (const t of app.S.w.ting) if (t.type === 'del') t.laast = 0; app.slipp(); app.velgVerktoy('hand', true); this.K = new Kamp(app.S.w, this.o.prove); app.ui.oppdater(); }
  steg(h) { const { K } = this; if (this.fase !== 'prove' || !K) return; K.steg(h); if (K.slutt) this._dom(); }
  brudd(e) { if (this.fase === 'prove') this.K?.brudd(e); }

  _dom() {
    const { app, K } = this, v = K.vinner; this.fase = 'dom'; if (v >= 0) this.poeng[v]++; /* uavgjort gir ingen poeng */ const tall = K.ut.map(u => (u ? u.verdi : K.verdi)), holdt = K.ut.map(u => !u); this.runder.push({ id: this.id, navn: BRETT[this.id].navn, vinner: v, tall, holdt, hvorfor: K.ut.map(u => (!u ? null : u.brudd && u.hvorfor !== 'egg' ? this.app.bruddtekst(u.brudd).tittel : BRETT[this.id].tapt)), laer: BRETT[this.id].laer, skjelv: this.o.prove === 'skjelv', kule: this.o.prove === 'kule' }); this.nr++;
    const siste = this.nr >= this.antall || Math.abs(this.poeng[0] - this.poeng[1]) > this.antall - this.nr; app.modus = 'pause'; app.lyd.klikk(v < 0 ? 'sett' : 'klar'); if (v >= 0 && !app.ro) app._feire();
    if (siste) { const [a, b] = this.poeng; this.vant = a > b ? 0 : b > a ? 1 : -1; if (this.mot === 'maskin' && this.vant === 0) { this.opp = this.nivaa < NIVAA.length; app.settInnst({ duellnivaa: Math.min(NIVAA.length, this.nivaa + 1) }); } }
    app.ui.visKort(null); app.ui.visDuelldom(this, siste); app.ui.oppdater(); app.rordBilde(500);
  }
  // Hvor mye hver av dem har brukt, til streken i toppen
  brukt(s) { return egne(this.app.S.w, s).reduce((k, t) => k + t.kg, 0); }

  // Det du bygde i denne runden, som noen andre kan bygge mot. Lagres før det slippes, så det er helt
  utfordring() { const s = 0, r = this.runder.at(-1), j = this.app.S.bygg; if (!r || !j) return null; return { duell: { id: this.id, fro: this.frobrett, navn: this.navn[s] === 'Du' ? '' : this.navn[s], verdi: r.tall[s] }, scene: { bredde: j.bredde, g: j.g, t: j.t, mat: this.o.mat[0], ting: j.ting.filter(t => t.type === 'del' && t.x < 0 && t.mat !== 'egg').map(({ id, merke, laast, former, ...t }) => t), ledd: [] } }; }

  // Navnene og tallene på selve brettet
  tegn(x, T, lys) {
    const { app, K } = this, F = FARGE[lys ? 'lys' : 'mork']; x.save(); x.textAlign = 'center'; const fam = getComputedStyle(document.body).fontFamily, smal = app.smal;
    if (this.fase === 'klar' || this.fase === 'bygger' || this.fase === 'maskin') { const z = this.soner[this.side], [a, b] = app.sk(z[0], z[3]), [c, d] = app.sk(z[2], z[1]); x.strokeStyle = F[this.side]; x.globalAlpha = .9; x.lineWidth = 1.5; x.setLineDash([2, 5]); x.strokeRect(a, b, c - a, d - b); x.setLineDash([]); x.globalAlpha = .045; x.fillStyle = F[this.side]; x.fillRect(a, b, c - a, d - b); x.globalAlpha = 1; }
    if (K && this.fase === 'prove') for (const s of [0, 1]) { const l = K.lodd[s], u = K.ut[s], [tx, ty] = BRETT[this.id].tall || [.4, .3], [X, Y] = app.sk(s ? tx : tx - .8, ty); if (!l || K.t < 1.4) continue; x.font = `800 ${smal ? 21 : 34}px ${fam}`; x.lineWidth = 6; x.lineJoin = 'round'; x.strokeStyle = T.bak; const t = this.verdi(u ? u.verdi : K.verdi); x.strokeText(t, X, Y); x.fillStyle = u ? T.dempet : F[s]; x.fillText(t, X, Y); if (u) { x.font = `600 ${smal ? 12 : 14}px ${fam}`; const h = u.hvorfor === 'brudd' ? 'Den røk' : BRETT[this.id].tapt.slice(0, -1); x.strokeText(h, X, Y + (smal ? 17 : 22)); x.fillStyle = T.tekst; x.fillText(h, X, Y + (smal ? 17 : 22)); } else if (K.sprekk[s]) { x.font = `600 ${smal ? 12 : 14}px ${fam}`; x.strokeText('Sprukket, men står', X, Y + (smal ? 17 : 22)); x.fillStyle = T.tekst; x.fillText('Sprukket, men står', X, Y + (smal ? 17 : 22)); } }
    x.restore();
  }
}

// En utfordring fra en kode: { duell: { id, fro, navn, verdi }, scene }. Flatene flyttes til høyre side av brettet
export function motstander(r) { if (!BRETT[r?.duell?.id]) return null; const flater = r.scene.ting.filter(t => t.type === 'del' && t.mat !== 'egg').map(t => translate(t.flate.map(q => q.map(([x, y]) => { const a = t.a || 0, c = Math.cos(a), s = Math.sin(a); return t.lokal ? [t.x + c * x - s * y, t.y + s * x + c * y] : [x, y]; })), .8, 0)); return flater.length ? { ...r.duell, flater } : null; }
