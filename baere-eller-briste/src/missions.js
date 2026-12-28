// Oppdragene: reglene for en runde, stjernene og kontrollen av oppdrag fra andre.
// Selve oppdragene ligger i oppdrag/alle.js, og dagens oppdrag lages i oppdrag/dagens.js.
//
// Slik brukes det:
//   const w = bygg(oppdrag);                 // scenen (låst) og det du får utdelt
//   … spilleren bygger, w.add / w.edit / w.join …
//   const r = new Runde(oppdrag, w);         // når tyngden slås på
//   w.step(dt); const s = r.step(dt);        // verdenen først, så runden. Runden flytter ingenting selv, og rører ikke w.drain()
import { maal } from './mann.js';
import { klang, note, cent } from './tone.js';
import { settMarsh, hoyde } from './konk.js';
import { ut as stafettut, FRIST } from './stafett.js';
import { World } from './world.js';
import { MATERIALER } from './materials.js';
import * as G from './geom.js';
export { OPPDRAG } from '../oppdrag/alle.js';
export { dagens } from '../oppdrag/dagens.js';

// Tar med det som er låst, og så det som er ditt: start, losning, eller noe du har lagret ({ ting, ledd }).
export function bygg(o, egne = o.start) {
  const laas = l => (l || []).map(t => ({ ...t, laast: 1 })), w = World.load({ ...o.scene, ting: laas(o.scene.ting), ledd: laas(o.scene.ledd) }); for (const m of o.mal) if (m.type === 'kurv') for (const t of w.ting) if (t.merke === m.merke) w.penner.push({ id: w._id++, t, l: [0, 0], sti: [] }); // sporet etter forrige kast er siktet
  if (egne) {
    for (const t of egne.ting || []) { const n = w.add({ mat: o.mat?.[0], ...t }); if (n) { if (t.merke) n.merke = t.merke; if (t.uknuselig) n.uknuselig = 1; } }
    const id = i => w.ting.find(t => t.id === i);
    for (const l of egne.ledd || []) {
      if (l.ai === undefined) w.join(l); else if (l.type === 'tau') w.join({ type: 'tau', lengde: l.lengde, k: l.k, demp: l.demp, a: w._ver(id(l.ai), l.la), b: w._ver(id(l.bi), l.lb) }); // lagret av w.save()
      else { const T = [id(l.ai), id(l.bi)].filter(Boolean); if (T.length) w.join({ ...l, id: undefined, ting: T }); }
    }
  }
  return w;
}

// Alt som skal synes på en liten skjerm: [x0, y0, x1, y1] i meter.
export function ramme(o) {
  if (o.bilde) return [...o.bilde]; // når det viktige er lite, og resten bare er sokler
  const b = [Infinity, Infinity, -Infinity, -Infinity], B = o.scene.bredde, ta = (x0, y0, x1, y1) => { b[0] = Math.min(b[0], x0); b[1] = Math.min(b[1], y0); b[2] = Math.max(b[2], x1); b[3] = Math.max(b[3], y1); };
  if (o.sone) ta(...o.sone); for (const m of o.mal) if (m.type === 'loft') ta(0, m.y, 0, m.y); for (const m of o.mal) if (m.type === 'brudd') ta(m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r);
  for (const t of [...o.scene.ting, ...(o.start?.ting || [])]) {
    if (!t.flate) { const r = t.type === 'bil' ? (t.str || B * .15) * .5 : t.str || B * .05; ta(t.x - r, t.y - r * .4, t.x + r, t.y + r * 2); continue; }
    const q = G.bounds(t.flate), [dx, dy] = t.lokal ? [t.x, t.y] : [0, 0]; if (t.type === 'del') ta(q[0] + dx, q[1] + dy, q[2] + dx, q[3] + dy); else ta(q[0] + dx, q[3] + dy - B * .06, q[2] + dx, q[3] + dy); // av det som står fast, holder det å se toppen
  }
  return [Math.max(b[0], -B / 2), b[1], Math.min(b[2], B / 2), b[3]].map((v, i) => (Number.isFinite(v) ? v : [-B / 2, -B / 3, B / 2, B / 3][i]));
}

export const stjerner = (o, kg) => (o.hoyest ? 1 + (o.stjerner || []).filter(g => kg >= g * .9995).length : o.stjerner && kg <= o.stjerner[1] * 1.0005 ? 3 : o.stjerner && kg <= o.stjerner[0] * 1.0005 ? 2 : 1);

// ---------- tall som tekst ----------
const komma = (v, d) => v.toFixed(d).replace('.', ',');
export const kgTekst = k => (k < .01 ? komma(k * 1000, 1) + ' g' : k < 1 ? Math.round(k * 1000) + ' g' : k < 10 ? komma(k, 2) + ' kg' : k < 100 ? komma(k, 1) + ' kg' : k < 10000 ? Math.round(k) + ' kg' : komma(k / 1000, 1) + ' tonn');
export const nTekst = F => (F < 10 ? komma(F, 1) + ' N' : F < 1000 ? Math.round(F) + ' N' : F < 1e5 ? komma(F / 1000, 1) + ' kN' : F < 1e6 ? Math.round(F / 1000) + ' kN' : komma(F / 1e6, 2) + ' MN');

const NAVN = { lodd: 'Loddet', kule: 'Kula', kasse: 'Lastebilen', del: 'Tingen', presse: 'Pressa' };
const RYKER = { strekk: 'dratt i stykker', trykk: 'klemt i stykker', flyt: 'bøyd for hardt', knekking: 'for lang og tynn' };
const RYK = (navn, slag, svai) => (svai ? 'Den svaiet over ende.' : slag === 'knekking' ? 'Noe var så langt og tynt at det bøyde ut til siden og knakk.' : `${navn} ble ${RYKER[slag]}.`);

// Bolter og tau må sitte i noe. Uten denne kan alt henge fra «veggen bak», og da er ingen oppdrag vanskelige.
// Godt nok: nær noe som står fast, eller der oppdraget selv har satt et ledd. Lodd og biler har ikke krok.
// Bruker løsningen i oppdraget veggen bak fritt, får spilleren lov til det samme. Gir null eller en setning til spilleren.
const TUNG = new Set(['lodd', 'kule', 'kasse', 'hjul', 'presse']);
export function leddfeil(o, w, bare = w.ledd) {
  if (o.fri) return null; // stafetten: hele veggen bak er til å feste i
  const B = w.bredde, faste = w.ting.filter(t => t.type === 'fast').map(t => w.verdensflate(t)), naer = p => faste.some(f => G.inside(f, ...p) || G.boundaryDist(f, ...p) <= .055 * B);
  const ender = l => (l.type !== 'tau' ? [[l.x, l.y]] : [l.a || (l.ai ? null : l.la), l.b || (l.bi ? null : l.lb)].filter(Array.isArray)), utdelt = (o.start?.ledd || []).flatMap(ender), kjent = p => utdelt.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .03 * B);
  const flater = [...o.scene.ting, ...(o.losning?.ting || [])].filter(t => t.flate).map(t => (t.lokal ? G.transform(t.flate, t.x, t.y, t.a || 0) : t.flate)), treff = p => flater.filter(f => G.inside(f, ...p)).length;
  if ((o.losning?.ledd || []).some(l => ender(l).some(p => (l.type === 'tau' ? !treff(p) && !o.scene.ting.some(t => !t.flate && Math.hypot(t.x - p[0], t.y - p[1]) < .15 * B) : l.bi === undefined ? treff(p) < 2 : !l.bi) && !naer(p) && !kjent(p)))) return null;
  for (const l of bare) {
    if (l.laast || (l.type !== 'tau' && l.a?.tann && !l.b)) continue; /* et tannhjul har akselen med seg */ const E = l.type === 'tau' ? [[l.a, w._ver(l.a, l.la)], [l.b, w._ver(l.b, l.lb)]] : [[l.a, w._ver(l.a, l.la)], [l.b, w._ver(l.a, l.la)]];
    for (const [t, p] of E) { if (kjent(p)) continue; if (t && TUNG.has(t.type) && !t.mag && !t.loft && !o.mal.some(m => m.type === 'loft' && m.merke === t.merke)) return `${NAVN[t.type] || 'Hjulet'} har ikke krok. Fest i noe du har laget.`; if (!t && !naer(p)) return l.type === 'tau' ? (l.k ? 'Den ene enden av fjæra sitter i løse lufta. Fest den i bakken eller i noe du har laget.' : 'Tauet henger i løse lufta. Fest det i noe.') : 'En bolt sitter i løse lufta. Den må nær noe som står fast.'; }
  }
  return null;
}

export class Runde {
  constructor(o, w) {
    Object.assign(this, { o, w, tid: 0, brudd: [], svar: null, kg: w.masse(), B: w.bredde }); this._sett = new Set(); this._laaste = new WeakSet(); this._ledd = new WeakSet(); this.energi = 0;
    // Lytt der bruddene skjer. Da spiller det ingen rolle hvem som tømmer w.drain(), eller når.
    const lytter = e => this._nyttBrudd(e); if (w._bruddlyttere) w._bruddlyttere = [lytter]; else { w._bruddlyttere = [lytter]; const brist = w.brist; w.brist = function (...a) { const e = brist.apply(this, a); if (e) for (const f of this._bruddlyttere) f(e); return e; }; }
    this._ystart = new Map(w.ting.filter(t => t.type === 'del').map(t => [t.id, t.y])); this.mal = o.mal.map(m => ({ m, ting: m.merke ? this._finn(m.merke) : [], ok: false, del: 0 }));
    if (!o.fall) { for (const q of this.mal) if (q.m.type === 'hold') for (const t of q.ting) if (t.type === 'lodd') t.mykt = true; if (w.ting.some(t => t.mykt)) for (const t of w.ting) if (t.type === 'del' && t.dyn) t.mykt = true; } // alt senkes rolig på plass, så det er vekta som avgjør, ikke fallet
    for (const q of this.mal) if (q.m.type === 'hoyt') { const m = settMarsh(w); q.ting = m ? [m] : []; } for (const q of this.mal) { q.y0 = q.ting.map(t => t.y); q.x0 = q.ting[0]?.x ?? 0; q.best = 0; q.sist = 0; if (q.m.type === 'ut') stafettut(q, 0, w); }
  }
  // Det stjernene måles i: vekta, eller hvor mange cent tonen bommer
  _av() { const q = this.mal.find(q => q.m.type === 'tone'); return q ? Math.abs(q.av ?? 1e9) : this.o.poeng === 'energi' ? this.energi : this.o.poeng === 'g' ? this.mal.find(q => q.m.type === 'mykt')?.verst ?? 99 : this.o.poeng === 'mm' ? this.mal.find(q => q.m.type === 'brudd')?.av ?? 1 : this.o.poeng === 'sek' ? this.mal.find(q => q.m.type === 'ring')?.naar ?? this.tid : this.o.poeng === 'baerer' ? (this.mal.find(q => q.m.type === 'mest')?.kraft || 0) / 9.81 : this.o.poeng === 'hoyde' ? this.mal.find(q => q.m.type === 'hoyt')?.naa ?? 0 : this.o.poeng === 'grader' ? this.mal.find(q => q.m.type === 'rolig')?.verst ?? 90 : this.kg; }
  _finn(merke) {
    const t = this.w.ting.filter(t => t.merke === merke); if (t.length) return t; // lagrede presser og biler kan ha mistet merket: finn dem på type og plass
    return this.o.scene.ting.filter(s => s.merke === merke).map(s => this.w.ting.filter(t => t.type === (s.type === 'bil' ? 'kasse' : s.type === 'lodd' && s.form === 'kule' ? 'kule' : s.type) && !t.merke).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0]).filter(Boolean);
  }
  _nyttBrudd(e) { if (this._sett.has(e)) return; this._sett.add(e); e.laastDel = !!(e.del?.laast || this._laaste.has(e.del)); if (e.laastDel) for (const b of e.biter || []) this._laaste.add(b); this.brudd.push(e); }

  step(dt) {
    if (this.svar && this.svar.status !== 'gar' && this.svar.status !== 'tung') return this.svar; const { w, o } = this; this.tid += dt;
    for (const h of w.hendelser) if (h.type === 'brudd') this._nyttBrudd(h); else if (h.type === 'flyt' && !h.del?.laast) this.boyd ||= h;
    this.nye = this.brudd.slice(this._lest || 0); this._lest = this.brudd.length; const delmal = [], nyeLedd = w.ledd.filter(l => !this._ledd.has(l)); let hvorfor = nyeLedd.length ? leddfeil(o, w, nyeLedd) : null; for (const l of nyeLedd) { this._ledd.add(l); if (l.k && !l.laast) { const p = w._ver(l.a, l.la), q = w._ver(l.b, l.lb); this.energi += this._e0?.has(l.id) ? 0 : .5 * l.k * (Math.hypot(p[0] - q[0], p[1] - q[1]) - l.lengde) ** 2; } }
    if (this.levende && !this.brudd.length) this._avkapp(dt); if (!this.brudd.length) this.kg = w.masse(); // du kan skjære mens det står, men splinter teller ikke som spart
    for (const q of this.mal) { const r = this['_' + q.m.type](q, dt); q.ok = r.ok; q.del = r.ok ? 1 : Math.max(0, Math.min(.99, r.del ?? 0)); if (r.feil && !hvorfor) hvorfor = r.feil; delmal.push({ tekst: r.tekst, ok: r.ok, verdi: r.verdi ?? '' }); }
    const tung = o.maksKg && this.kg > o.maksKg * 1.001, resten = this.mal.every(q => q.ok || q.m.type === 'under'), alt = this.mal.every(q => q.ok);
    const baretung = !hvorfor && resten && (tung || !alt); if (baretung && !this.levende) hvorfor = `Det holdt, men det er for tungt: ${kgTekst(this.kg)}.`; /* levende: i appen kan man sage videre mens det står, og klarer det i det vekta er lav nok */
    if (!hvorfor && !alt && !baretung && this.tid > 90) hvorfor = 'Det skjedde ikke noe mer.';
    if (hvorfor && !o.start && !this.kg && !w.ledd.some(l => !l.laast) && /falt\.$/.test(hvorfor) && !w.ting.some(t => t.type === 'del' && t.dyn && !t.laast)) hvorfor = 'Det var ingenting under. Tegn noe først.';
    // Ingenting røk, og alt du tegnet, falt med: da var det for kort, eller lå ikke på noe fast
    if (hvorfor && !o.start && !o.fall && /falt\.$/.test(hvorfor) && !this.brudd.length && !w.ledd.some(l => !l.laast)) { const D = w.ting.filter(t => t.type === 'del' && t.dyn && !t.laast); if (D.length && D.every(t => this._ystart.has(t.id) && this._ystart.get(t.id) - t.y > .07 * this.B)) hvorfor += D.length === 1 ? ' Det du tegnet, falt med. Det må nå fram til noe fast på begge sider.' : ' Alt du tegnet, falt med. Noe av det må hvile på noe fast.'; }
    const tids = this.mal.filter(q => q.m.type !== 'hel' && q.m.type !== 'under'), framdrift = tids.length ? tids.reduce((s, q) => s + q.del, 0) / tids.length : alt ? 1 : 0;
    return this.svar = { status: hvorfor ? 'feil' : baretung ? 'tung' : alt ? 'klart' : 'gar', hvorfor: hvorfor || '', framdrift: hvorfor || !alt ? Math.min(.99, framdrift) : 1, delmal, kg: this.kg, stjerner: alt && !hvorfor && !baretung ? stjerner(o, this._av()) : 0 };
  }

  // Bitene du sager av mens det står, teller ikke når de har falt av: de henger ikke lenger sammen med noe som bærer lasten
  _avkapp(dt) {
    const { w } = this; this._fra ||= new Set(w.ting.map(t => t.id)); const nye = w.ting.filter(t => t.type === 'del' && t.dyn && !t.laast && !this._fra.has(t.id)); if (!nye.length) return; const med = new Set(w.ting.filter(t => t.dyn && t.type !== 'del' || (t.merke && t.dyn))), par = [...w.kontakter.map(k => [k.a, k.b]), ...w.ledd.map(l => [l.a, l.b])].filter(([a, b]) => a?.dyn && b?.dyn); for (let n = -1; n !== med.size;) { n = med.size; for (const [a, b] of par) { if (med.has(a)) med.add(b); if (med.has(b)) med.add(a); } }
    const bare = w.ting.some(t => t.type === 'del' && t.dyn && !t.laast && med.has(t)); for (const t of nye) { t._los = bare && !med.has(t) ? (t._los || 0) + dt : 0; t.avkapp = t._los > .35; if (t.avkapp) (this.kapp ||= new Set()).add(t.id); else this.kapp?.delete(t.id); }
  }

  // Skjærer du i noe mens det står, blir det en ny ting med samme merke. Er den gamle borte uten å ha røket, følger vi den nye.
  _lever(q, i) { const t = q.ting[i]; if (this.w.ting.includes(t)) return t; if (this.brudd.some(e => e.del === t)) return null; const n = this.w.ting.find(n => n.merke && n.merke === t.merke && n.type === t.type && !q.ting.includes(n)); if (n) q.ting[i] = n; return n || null; }
  _navn(t) { return t.navn || [...this.o.scene.ting, ...(this.o.start?.ting || [])].find(s => s.merke && s.merke === t.merke)?.navn || NAVN[t.type] || 'Tingen'; }
  _hold(q) {
    const { m, ting, y0 } = q, sek = Math.min(this.tid, m.sek), navn = ting[0] ? this._navn(ting[0]) : 'Tingen', tekst = `${ting.length > 1 ? 'Alt' : navn} ${m.fall ? 'er helt' : 'holder seg oppe'}`; let feil = ting.length ? null : 'Det som skulle holdes, finnes ikke.';
    ting.forEach((t, i) => { if (feil) return; const n = this._lever(q, i), f = n ? y0[i] - n.y : 0; if (!n) feil = t.type === 'del' ? `${this._navn(t)} gikk i stykker.` : `${this._navn(t)} forsvant.`; else if (f > .1 * this.B && !m.fall) feil = `${this._navn(t)} falt.`; });
    // Seier først når det står i ro: ikke på vei ned, og ikke på vei opp
    const Y = ting.map((t, i) => this._lever(q, i)?.y ?? 0); if (!q.yr || Y.some((y, i) => Math.abs(y - q.yr[i]) > .006 * this.B)) { q.yr = Y; q.tr = this.tid; } const ro = (this.tid - q.tr > .25 || this.tid > m.sek + 5) && Y.every((y, i) => y - y0[i] < .03 * this.B);
    return { tekst, ok: !feil && ro && this.tid >= m.sek - 1e-6, verdi: `${komma(sek, 1)} av ${komma(m.sek, m.sek % 1 ? 1 : 0)} s`, del: sek / m.sek, feil };
  }
  _fram(q) {
    const { m, ting: [t], y0, x0 } = q, tekst = `${t ? this._navn(t) : 'Bilen'} kommer over`; if (!t) return { tekst, ok: false, feil: 'Det som skulle fram, finnes ikke.' };
    const vei = m.x - x0, gatt = (t.x - x0) / (vei || 1), borte = !this.w.ting.includes(t), fall = y0[0] - t.y; q.naadd ||= !borte && gatt >= 1; if (gatt > q.best + .005) { q.best = gatt; q.sist = this.tid; }
    const feil = q.naadd ? null : borte || fall > (t.type === 'kasse' ? .15 : .7) * this.B ? `${this._navn(t)} falt.` : this.tid - q.sist > 4 ? `${this._navn(t)} står fast.` : null;
    return { tekst, ok: q.naadd, verdi: Math.round(Math.max(0, Math.min(1, q.best)) * 100) + ' %', del: q.best, feil };
  }
  // Noe skal treffe klokka. Det som alt var borti den da tida begynte, teller ikke
  _ring(q) {
    const t = this._lever(q, 0), tekst = `${t ? this._navn(t) : 'Klokka'} ringer`; if (!t) return { tekst, ok: false, feil: 'Klokka er borte.' }; if (t._slaatt > .15) { q.naadd = true; q.naar ??= t._slaatt; } let v = 0; for (const o of this.w.ting) if (o.dyn) { const f = o.pb.getLinearVelocity(); v = Math.max(v, Math.hypot(f.x, f.y) / this.w.S); } if (v > .05 * this.B || q.sist === undefined) q.sist = this.tid;
    return { tekst, ok: !!q.naadd, del: 0, feil: !q.naadd && this.tid - q.sist > 1.4 && this.tid > 2.5 ? 'Alt falt til ro, og klokka ringte aldri.' : null };
  }
  // Sprellemannen skal ikke kjenne mer enn et visst antall g, helt til alt har roet seg
  _mykt(q) {
    const { m } = q, t = this._lever(q, 0), tekst = `${t ? this._navn(t) : 'Han'} kjenner mindre enn ${komma(m.g, m.g % 1 ? 1 : 0)} g`; if (!t) return { tekst, ok: false, feil: 'Sprellemannen er borte.' }; maal(this.w); const M = t._maaler, v = Math.max(M?.storst || 0, M?.topp || 0); q.verst = v; if (v > m.g) q.over ??= this.tid;
    return { tekst, ok: this.tid >= m.sek && v <= m.g, verdi: `${komma(v, 1)} g`, del: this.tid / m.sek, feil: q.over !== undefined && this.tid - q.over > .9 ? `${this._navn(t)} kjente ${Math.round(v)} g.` : null };
  }
  // Noe skal opp over en strek. Står det stille for lenge, var kraften for liten
  _loft(q) {
    const { m, y0 } = q, t = this._lever(q, 0), tekst = `${t ? this._navn(t) : 'Loddet'} kommer over streken`; if (!t) return { tekst, ok: false, feil: 'Det som skulle opp, er borte.' }; const topp = t.y + (t.str ? 0 : 0), d = (topp - y0[0]) / (m.y - y0[0] || 1); if (d > q.best + .01) { q.best = d; q.sist = this.tid; } q.naadd ||= d >= 1;
    return { tekst, ok: q.naadd, verdi: Math.round(Math.max(0, Math.min(1, q.best)) * 100) + ' %', del: q.best, feil: q.naadd ? null : topp < y0[0] - .1 * this.B ? `${this._navn(t)} falt.` : this.tid - q.sist > 5 ? (q.best < .03 && this.o.verktoy.includes('ballong') ? `${this._navn(t)} lettet ikke. Det trengs mer løft.` : q.best < .03 ? `${this._navn(t)} kom nesten ikke opp. Dra rettere, eller nærmere akselen.` : `Det stoppet opp etter ${Math.round(q.best * 100)} % av veien.`) : null };
  }
  // Noe skal ligge i ro i vinden, uten å vri seg
  _rolig(q) {
    const { m } = q, t = this._lever(q, 0), sjo = !!this.w.hav, tekst = `${t ? this._navn(t) : 'Det'} ${sjo ? 'krenger' : 'vrir seg'} mindre enn ${m.grader}°`; if (!t) return { tekst, ok: false, feil: 'Det som skulle ligge i ro, er borte.' }; q.a0 ??= t.a; const v = Math.abs(t.a - q.a0) * 57.29578; if (sjo) { q.verst = Math.max(q.verst ?? 0, v); return { tekst, ok: this.tid >= m.sek && q.verst <= m.grader, verdi: `nå ${komma(v, 0)}°, på det meste ${komma(q.verst, 0)}°`, del: this.tid / m.sek, feil: q.verst > Math.max(50, m.grader) ? `${this._navn(t)} kantret.` : this.tid >= m.sek && q.verst > m.grader ? `${this._navn(t)} krenget ${komma(q.verst, 0)}°.` : null }; } if (this.tid > Math.min(10, m.sek * .4)) { const g = q.gj ??= { s: 0, n: 0 }; g.s += t.a; g.n++; q.verst = Math.max((q.verst ?? 0), Math.abs(t.a - g.s / g.n) * 57.29578); } // vinden får lov til å skyve den litt til ro først
    return { tekst, ok: this.tid >= m.sek && (q.verst ?? 0) <= m.grader, verdi: `${komma(q.verst ?? 0, 1)}°`, del: this.tid / m.sek, feil: (q.verst ?? 0) > Math.max(24, m.grader) || (this.tid >= m.sek && (q.verst ?? 0) > m.grader) ? `${this._navn(t)} danset. Det vred seg ${komma(q.verst, 0)}°.` : v > 60 ? 'Den blåste over ende.' : null };
  }
  // Noe skal holdes tørt til sjøs
  _flyt(q) {
    const { m } = q, t = this._lever(q, 0), navn = t ? this._navn(t) : 'Loddet', tekst = `${navn} holder seg tørt`; if (!t) return { tekst, ok: false, feil: `${navn} forsvant.` }; const vaat = t._sjo?.vaat || 0; q.vt = vaat > .45 ? (q.vt || 0) + 1 : 0; // litt vann i bunnen av båten er lov
    const baat = this.w.ting.filter(d => d.type === 'del' && !d.laast && d.dyn).sort((a, b) => b.kg - a.kg)[0], flyter = baat?._sjo && baat._sjo.vaat < .75, b = flyter && G.bounds(this.w.verdensflate(baat)), inne = b && t.x > b[0] && t.x < b[2] && t.y > b[1];
    return { tekst, ok: this.tid >= m.sek && !q.vt, verdi: `${komma(Math.min(this.tid, m.sek), 1)} av ${komma(m.sek, 0)} s`, del: this.tid / m.sek, feil: q.vt > 55 ? (inne ? `Vannet kom inn, og ${navn.toLowerCase()} ble vått.`.replace('kula ble vått', 'kula ble våt') : flyter ? `${navn} gikk over bord.` : 'Det sank.') : null };
  }
  // Noe skal holde seg oppe uten å hvile på noe. Å streife en vegg er lov
  _svev(q) {
    const { m } = q, t = this._lever(q, 0), navn = t ? this._navn(t) : 'Den', tekst = `${navn} svever fritt`; if (!t) return { tekst, ok: false, feil: `${navn} gikk i stykker.` }; const w = this.w, under = w.kontakter.some(k => { const paa = k.b === t ? 1 : k.a === t ? -1 : 0; return paa && paa * k.fy > 1.5 * Math.abs(k.fx) && k.y < t.y; }) || !(t.y < q.y0[0] + .5 * this.B); if (under || !(this.tid > .4)) q.sist = this.tid; const n = this.tid - q.sist; // kraft oppover fra noe under er å hvile
    return { tekst, ok: n >= m.sek, verdi: `${komma(Math.min(n, m.sek), 1)} av ${komma(m.sek, 0)} s`, del: n / m.sek, feil: n < m.sek && this.tid > 14 ? `${navn} kom borti noe hele tiden.` : this.tid > 3 && q.ro > 2 ? `${navn} ble liggende nede.` : (q.ro = under ? (q.ro || 0) + 1 / 60 : 0, null) };
  }
  // Noe skal lande og bli liggende mellom to vegger
  _kurv(q, dt) {
    const { m } = q, t = q.ting[0], tekst = `${t ? this._navn(t) : 'Kula'} havner i kurven`; if (!t || !this.w.ting.includes(t)) return { tekst, ok: false, feil: 'Kula forsvant ut av bildet.' };
    const v = t.pb.getLinearVelocity(), S = this.w.S, fart = Math.hypot(v.x, v.y) / S, inni = t.x > m.x0 && t.x < m.x1 && t.y < m.y1, flyttet = Math.hypot(t.x - q.x0, t.y - q.y0[0]) > .12 * this.B; q.ute ||= flyttet; q.ro = q.ute && inni && fart < .12 * this.B ? (q.ro || 0) + dt : 0; q.stille = fart < .01 * this.B ? (q.stille || 0) + dt : 0; const naermest = t.x < m.x0 ? m.x0 - t.x : t.x > m.x1 ? t.x - m.x1 : 0; q.best = Math.max(q.best, q.ute ? Math.max(0, 1 - Math.hypot(naermest, Math.max(0, t.y - m.y1)) / this.B) : 0);
    const cm = d => (d < 1 ? Math.round(d * 100) + ' cm' : komma(d, 1) + ' m'); return { tekst, ok: q.ro > .5, verdi: '', del: q.best, feil: inni ? null : q.ute && q.stille > 1 ? (naermest ? `Den bommet med ${cm(naermest)}. ${t.x < m.x0 ? 'Den må lenger.' : 'Den gikk for langt.'}` : 'Den ble liggende oppå noe.') : !q.ute && this.tid > 5 ? 'Kula ble liggende der den var.' : t.x > m.x1 + .6 * this.B ? 'Den gikk altfor langt.' : null };
  }
  // Tonen: hva klinger det i når du banker på? Enten en bestemt tone (hz), eller hvor mange ganger grunntonen den neste er (forhold).
  _tone(q) {
    const { m } = q, t = this._lever(q, 0), tekst = m.forhold ? `Overtonen er ${m.forhold} ganger grunntonen` : `Klinger i ${note(m.hz).navn}`; if (!t?.fem) return { tekst, ok: false, feil: 'Staven er borte.' };
    if (!q.k) q.k = klang(this.w, t); const h = q.k.hz, av = q.av = m.forhold ? cent(h[1] / h[0], m.forhold) : cent(h[0], m.hz), ok = Math.abs(av) <= m.cent + .5, verdi = m.forhold ? `${komma(h[1] / h[0], 2)} ganger` : `${komma(h[0], h[0] < 100 ? 1 : 0)} Hz`, n = Math.round(Math.abs(av));
    return { tekst, ok: ok && this.tid >= 1.3, verdi, del: Math.min(1, this.tid / 1.3), feil: !ok && this.tid >= 1.3 ? (m.forhold ? `Overtonen er ${verdi} grunntonen. Den skal ${av < 0 ? 'opp' : 'ned'} til ${m.forhold}.` : `Den klinger i ${verdi}. Det er ${n} cent for ${av > 0 ? 'høyt' : 'lavt'}.`) : null };
  }
  _last(q, dt) {
    const { m, ting: [p] } = q, tekst = `Tåler ${nTekst(m.N)} fra pressa`; if (!p) return { tekst, ok: false, feil: 'Pressa finnes ikke.' }; const { w } = this;
    const paa = w.kontakter.filter(k => k.a === p || k.b === p), F = paa.reduce((s, k) => s + ((k.a === p ? k.b : k.a)?.type === 'del' ? Math.hypot(k.fx, k.fy) : 0), 0), treff = F > 0; // det som teller, er kraften som kommer fram
    if (treff && p.F > 0 && !q.fra) q.fra = [p.x, p.y]; const flyttet = q.fra ? Math.hypot(p.x - q.fra[0], p.y - q.fra[1]) / this.B : 0; q.kraft = Math.max(q.kraft || 0, Math.min(p.F, F)); q.full = p.F >= m.N * .999 && F >= m.N * .9 ? (q.full || 0) + dt : 0; q.naadd ||= q.full >= .5; // la siste newton få virke litt
    const e = q.naadd ? null : this.brudd[0], feil = q.naadd ? null : e ? `Det røk ved ${nTekst(p.brakk ?? p.F)}. ${RYK(e.mat.navn, e.grunn.slag, e.grunn.svai)}` : flyttet > .03 ? 'Det ga etter og flyttet seg.' : p.tilstand === 'ferdig' ? 'Pressa mistet taket.' : paa.length && !treff && p.F > m.N * .05 ? 'Pressa traff ikke det du har laget.' : this.tid > 5 && !(p.F > 0) ? 'Pressa traff ingenting.' : this.tid > 10 + 3 * p.maks / p.rate ? 'Pressa fikk ikke ordentlig tak.' : null;
    return { tekst, ok: !!q.naadd, verdi: `${nTekst(q.naadd ? m.N : q.kraft)} av ${nTekst(m.N)}`, del: q.kraft / m.N, feil };
  }
  // Stafetten: kula skal ut til høyre, over streken, med det den har av fart
  _ut(q) {
    const { m } = q, tekst = 'Kula kommer ut til høyre'; if (q.ute) return { tekst, ok: true, verdi: '' }; const r = stafettut(q, this.tid, this.w); if (r.ute) { q.ute = r.ute; return { tekst, ok: true, verdi: '' }; }
    const cm = v => `${Math.max(1, Math.round(v * 100))} cm`; return { tekst, ok: false, verdi: r.fart !== undefined ? `${komma(r.fart, 1)} m/s` : '', del: r.x === undefined ? 0 : r.x + .5, feil: r.borte ? 'Kula forsvant.' : r.under ? `Den kom ut ${cm(m.y - r.y)} for lavt.` : r.stille > 1.6 ? (r.x < .46 ? `Kula stoppet ${cm(m.x - r.x)} før kanten.` : 'Kula stoppet på kanten.') : this.tid > FRIST ? 'Det tok for lang tid.' : null };
  }
  // Pressa tar i mer og mer til noe gir seg. Det som teller, er hvor langt den kom
  _mest(q, dt) {
    const { ting: [p] } = q, tekst = 'Bærer mest mulig'; if (!p) return { tekst, ok: false, feil: 'Pressa finnes ikke.' }; const { w } = this, paa = w.kontakter.filter(k => k.a === p || k.b === p), F = paa.reduce((s, k) => s + ((k.a === p ? k.b : k.a)?.type === 'del' ? Math.hypot(k.fx, k.fy) : 0), 0);
    p.rate = Math.max(q.r0 ??= p.rate, .42 * p.F); if (F > 0 && p.F > 0 && !q.fra) q.fra = [p.x, p.y]; const flyttet = q.fra ? Math.hypot(p.x - q.fra[0], p.y - q.fra[1]) / this.B : 0; if (q.slutt === undefined) { if (F > .3 * p.F) q.kraft = Math.max(q.kraft || 0, p.F); if (q.fra && (this.brudd.length || flyttet > .06 || p.tilstand === 'ferdig' || p.F >= p.maks)) q.slutt = this.tid; }
    const e = this.brudd[0]; if (e && q.fra) q.kraft = p.brakk ?? q.kraft; return { tekst, ok: q.slutt !== undefined && this.tid - q.slutt > 1.1 && q.kraft > .5, verdi: kgTekst((q.kraft || 0) / 9.81), del: 0, feil: !q.fra && this.brudd.length ? `Den røk før pressa kom fram. ${RYK(e.mat.navn, e.grunn.slag, e.grunn.svai)}` : !q.fra && this.tid > .4 && w.ting.some(t => t.type === 'del' && t.dyn) && w.ting.every(t => t.type !== 'del' || !t.dyn || t.y < -.12 * this.B) ? 'Den falt ned mellom sokkelene. Den må hvile på begge.' : !q.fra && this.tid > 7 ? 'Pressa traff ingenting. Bygg noe under den.' : q.slutt !== undefined && this.tid - q.slutt > 1.1 && !(q.kraft > .5) ? 'Det ga etter med en gang.' : null };
  }
  // Så høyt som mulig, med en marshmallow på toppen, og det skal stå når bordet har ristet ferdig
  _hoyt(q) {
    const { m, ting: [t], y0 } = q, tekst = 'Står når bordet har ristet'; if (!t) return { tekst, ok: false, feil: 'Tegn et tårn først.' }; const h0 = y0[0] + .019, h = this.w.ting.includes(t) ? hoyde(this.w, t) : 0, v = t.pb.getLinearVelocity(), ro = Math.hypot(v.x, v.y) / this.w.S < .05 * this.B; q.naa = h;
    return { tekst, ok: this.tid >= m.sek && h > .8 * h0 && ro, verdi: `${Math.round(h * 100)} cm`, del: this.tid / m.sek, feil: h < .7 * h0 ? (this.brudd.length ? `Tårnet knakk, og marshmallowen landet på ${Math.max(0, Math.round(h * 100))} cm.` : 'Tårnet veltet.') : this.tid > m.sek + 6 ? 'Det kom aldri til ro.' : null };
  }
  _brudd(q, dt) {
    const { m } = q, inni = (e, m) => Math.hypot(e.x - m.x, e.y - m.y) <= m.r, alle = this.o.mal.filter(m => m.type === 'brudd'), tekst = 'Ryker akkurat der'; if (!q.naadd) { const e = this.nye.find(e => inni(e, m)); if (e) { q.naadd = true; q.av = Math.abs(e.x - m.x); } }
    const ute = !this.mal.every(q => q.m.type !== 'brudd' || q.naadd) && this.nye.find(e => !alle.some(m => inni(e, m))), p = this.w.ting.find(t => t.type === 'presse'); q.stille = p && p.F >= p.maks * .999 ? (q.stille || 0) + dt : 0;
    return { tekst, ok: !!q.naadd, verdi: q.naadd ? 'ja' : 'ikke ennå', del: p ? p.F / p.maks : 0, feil: q.naadd ? null : ute ? 'Det røk, men på feil sted.' : q.stille > 1 ? 'Det røk ikke. Pressa ga alt den hadde.' : this.tid > (p ? 5 + p.maks / p.rate : 15) ? 'Ingenting røk.' : null };
  }
  _hel() {
    const lov = this.o.mal.filter(m => m.type === 'brudd'), e = this.brudd.find(e => !e.laastDel && !lov.some(m => Math.hypot(e.x - m.x, e.y - m.y) <= m.r));
    const b = !e && this.boyd; return { tekst: e ? 'Noe røk' : b ? 'Noe ble bøyd' : 'Ingenting ryker', ok: !e && !b, verdi: '', feil: e ? `${RYK(e.mat.navn, e.grunn.slag, e.grunn.svai)}` : b ? `${b.mat.navn}et ga etter og ble stående bøyd.` : null };
  }
  _under({ m }) { return { tekst: `Under ${kgTekst(m.kg)}`, ok: this.kg <= m.kg * 1.0005, verdi: kgTekst(this.kg) }; }
}

// ---------- kontroll av oppdrag, også de som andre har laget ----------
// Gir null når alt er i orden, ellers en feilmelding på norsk. Skal tåle hva som helst uten å kaste noe.
const TAK = { punkter: 4000, ring: 600, hull: 40, ting: 80, ledd: 120, mal: 6, tegn: 400000 };
const VERKTOY = ['strek', 'frihand', 'boks', 'sirkel', 'kutt', 'bolt', 'feste', 'tau', 'fjaer', 'motor', 'tannhjul', 'magnet', 'ballong', 'baand'];
class Feil extends Error {}
const nei = t => { throw new Feil(t); };
const obj = (v, hva) => (v && typeof v === 'object' && !Array.isArray(v) ? v : nei(`${hva} mangler eller er ødelagt.`));
const liste = (v, maks, hva) => (!Array.isArray(v) ? nei(`${hva} mangler eller er ødelagt.`) : v.length > maks ? nei(`For mye av ${hva.toLowerCase()}: ${v.length}, høyst ${maks}.`) : v);
const tall = (v, lav, hoy, hva) => (typeof v !== 'number' || !Number.isFinite(v) ? nei(`${hva} er ikke et tall.`) : v < lav || v > hoy ? nei(`${hva} er utenfor det som går.`) : v);
const ord = (v, maks, hva, tom) => (typeof v !== 'string' ? nei(`${hva} mangler.`) : !tom && !v.trim() ? nei(`${hva} er tom.`) : v.length > maks ? nei(`${hva} er for lang.`) : /[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(v) ? nei(`${hva} har tegn som ikke går.`) : v);
const punkt = (p, L, hva) => { if (!Array.isArray(p) || p.length !== 2) nei(`${hva} er ødelagt.`); tall(p[0], -L, L, hva); tall(p[1], -L, L, hva); return p; };

export function sjekk(o) {
  try { _sjekk(o); return null; } catch (e) { return e instanceof Feil ? e.message : 'Oppdraget er ødelagt.'; }
}

function _sjekk(o) {
  obj(o, 'Oppdraget'); if (JSON.stringify(o).length > TAK.tegn) nei('Oppdraget er for stort.');
  ord(o.id, 60, 'Navnet på oppdraget'); if (!/^[\w-]+$/.test(o.id)) nei('Id-en har tegn som ikke går.');
  ord(o.navn, 40, 'Navnet'); ord(o.kapittel ?? '', 40, 'Kapittelet', true); ord(o.tekst, 280, 'Teksten'); ord(o.laer ?? '', 280, 'Forklaringen', true); for (const h of liste(o.hint ?? [], 5, 'Hint')) ord(h, 220, 'Et hint');
  const s = obj(o.scene, 'Scenen'), B = tall(s.bredde, .02, 200, 'Bredden'), L = B * 5, tell = { p: 0 }; tall(s.g, .1, 30, 'Tyngden'); tall(s.t, B * 1e-4, B, 'Tykkelsen'); if (s.mat !== undefined) stoff(s.mat); if (s.hav !== undefined) { const q = obj(s.hav, 'Sjøen'); tall(q.y, -L, L, 'Vannet'); if (q.hoyde !== undefined) tall(q.hoyde, 0, B * .2, 'Bølgene'); if (q.lengde !== undefined) tall(q.lengde, B * .1, B * 10, 'Bølgene'); } if (s.skjelv !== undefined) { const q = obj(s.skjelv, 'Skjelvet'); tall(q.a, .01, 3, 'Styrken på skjelvet'); tall(q.f, .2, 12, 'Farten på skjelvet'); tall(q.sek, .5, 30, 'Lengden på skjelvet'); tall(q.om ?? 0, 0, 10, 'Ventetida før skjelvet'); } if (s.vind !== undefined) { const q = obj(s.vind, 'Vinden'); if (q.stoff !== 'luft' && q.stoff !== 'vann') nei('Vinden er av et ukjent slag.'); tall(q.fart, .01, 100, 'Vinden'); }
  const merker = new Map(); ting(s.ting, 'Scenen', merker); ledd(s.ledd ?? [], 'Scenen');
  if (!liste(o.mat, 8, 'Materialer').length) nei('Det må være minst ett materiale.'); o.mat.forEach(stoff);
  if (o.maksKg != null) tall(o.maksKg, 1e-6, 1e8, 'Vektgrensa');
  for (const v of liste(o.verktoy, 24, 'Verktøy')) if (!VERKTOY.includes(v)) nei('Et verktøy finnes ikke.');
  if (o.sone != null) { if (liste(o.sone, 4, 'Ruta').length !== 4) nei('Ruta er ødelagt.'); o.sone.forEach(v => tall(v, -L, L, 'Ruta')); if (!(o.sone[2] > o.sone[0] && o.sone[3] > o.sone[1])) nei('Ruta er snudd.'); }
  for (const [k, hva] of [['start', 'Det du får utdelt'], ['losning', 'Løsningen']]) if (o[k] != null) { obj(o[k], hva); ting(o[k].ting, hva, k === 'start' ? merker : new Map()); ledd(o[k].ledd ?? [], hva); }
  if (!liste(o.mal, TAK.mal, 'Mål').length) nei('Oppdraget har ikke noe mål.'); let ekte = 0;
  for (const m of o.mal) {
    obj(m, 'Et mål'); const peker = (...typer) => { ord(m.merke, 24, 'Merket på et mål'); if (!typer.includes(merker.get(m.merke))) nei('Et mål peker på noe som ikke finnes.'); };
    if (m.type === 'hold') { peker('lodd', 'del', 'bil'); tall(m.sek, .1, 30, 'Tida'); ekte++; } else if (m.type === 'fram') { peker('bil', 'lodd', 'del'); tall(m.x, -L, L, 'Målstreken'); ekte++; } else if (m.type === 'last') { peker('presse'); tall(m.N, 1e-6, 1e12, 'Kraften'); const p = s.ting.find(t => t.merke === m.merke); if (p && p.maks !== undefined && p.maks < m.N) nei('Pressa er for svak til målet.'); ekte++; }
    else if (m.type === 'mest') { peker('presse'); ekte++; } else if (m.type === 'hoyt') { tall(m.sek, 1, 20, 'Tida'); ekte++; }
    else if (m.type === 'brudd') { punkt([m.x, m.y], L, 'Ringen'); tall(m.r, B * .005, B, 'Ringen'); ekte++; } else if (m.type === 'tone') { peker('del'); if (m.forhold !== undefined) tall(m.forhold, 1.1, 20, 'Forholdet'); else tall(m.hz, 8, 20000, 'Tonen'); tall(m.cent, 1, 400, 'Slingringen'); ekte++; } else if (m.type === 'ring') { peker('del'); ekte++; } else if (m.type === 'mykt') { peker('del'); tall(m.g, 1, 500, 'Antall g'); tall(m.sek, 1, 60, 'Tida'); ekte++; } else if (m.type === 'rolig') { peker('del'); tall(m.grader, .1, 90, 'Gradene'); tall(m.sek, 1, 120, 'Tida'); ekte++; } else if (m.type === 'flyt') { peker('lodd', 'del'); tall(m.sek, 1, 60, 'Tida'); if (!s.hav) nei('Det mangler vann.'); ekte++; } else if (m.type === 'svev') { peker('del'); tall(m.sek, 1, 10, 'Tida'); ekte++; } else if (m.type === 'loft') { peker('lodd', 'del'); tall(m.y, -L, L, 'Streken'); ekte++; } else if (m.type === 'kurv') { peker('lodd'); tall(m.x0, -L, L, 'Kurven'); tall(m.x1, m.x0 + B * .01, L, 'Kurven'); tall(m.y1, -L, L, 'Kurven'); ekte++; } else if (m.type === 'under') tall(m.kg, 1e-6, 1e8, 'Vektmålet'); else if (m.type !== 'hel') nei('Et mål er av en type som ikke finnes.');
  }
  if (!ekte) nei('Oppdraget må ha noe som skal skje.');
  if (o.stjerner != null) { if (liste(o.stjerner, 2, 'Stjerner').length !== 2) nei('Stjernene er ødelagt.'); o.stjerner.forEach(v => tall(v, 0, 1e8, 'Stjernene')); if (o.hoyest ? o.stjerner[1] < o.stjerner[0] : o.stjerner[1] > o.stjerner[0]) nei('Tre stjerner må være vanskeligere enn to.'); }

  function stoff(m) { if (typeof m !== 'string' || !Object.hasOwn(MATERIALER, m)) nei('Et materiale finnes ikke.'); }
  function flate(f, hva) {
    let A = 0; liste(f, TAK.hull, hva).forEach((r, i) => { if (liste(r, TAK.ring, hva).length < 3) nei(`${hva} har en form uten nok hjørner.`); tell.p += r.length; if (tell.p > TAK.punkter) nei('Oppdraget har for mange punkter.'); r.forEach(p => punkt(p, L, hva)); if (!i) A = Math.abs(G.ringArea(r)); else if (!r.every(p => G.inside([f[0]], p[0], p[1]) || G.boundaryDist([f[0]], p[0], p[1]) < B * 1e-3)) nei(`${hva} har et hull som stikker utenfor formen.`); });
    if (!(A > (B * .003) ** 2)) nei(`${hva} har en form som er for liten.`);
  }
  function ting(l, hva, merker) {
    for (const t of liste(l, TAK.ting, hva)) {
      obj(t, hva); tell.t = (tell.t || 0) + 1; if (tell.t > TAK.ting * 2) nei('Oppdraget har for mange ting.');
      if (t.merke !== undefined) { ord(t.merke, 24, 'Et merke'); merker.set(t.merke, t.type === 'kule' ? 'lodd' : t.type); } if (t.navn !== undefined) ord(t.navn, 30, 'Et navn'); if (t.id !== undefined) tall(t.id, 0, 1e9, 'Et nummer');
      if (t.t !== undefined) tall(t.t, B * 1e-4, B, 'Tykkelsen'); if (t.a !== undefined) tall(t.a, -1e4, 1e4, 'En vinkel'); if (t.str !== undefined) tall(t.str, B * .002, B, 'Størrelsen');
      if (t.type === 'del' || t.type === 'fast') { flate(t.flate, hva); if (t.type === 'del' && t.mat !== undefined) stoff(t.mat); if (t.lokal || t.x !== undefined) punkt([t.x, t.y], L, 'Plassen'); }
      else if (t.type === 'lodd' || t.type === 'kule' || t.type === 'bil') { punkt([t.x, t.y], L, 'Plassen'); tall(t.kg, 1e-6, 1e8, 'Vekta'); if (t.fart !== undefined) tall(t.fart, -B * 3, B * 3, 'Farten'); if (t.form !== undefined && t.form !== 'lodd' && t.form !== 'kule') nei('Et lodd har en form som ikke finnes.'); }
      else if (t.type === 'presse') { punkt([t.x, t.y], L, 'Plassen'); for (const k of ['bredde', 'rate', 'maks']) if (t[k] !== undefined) tall(t[k], 1e-9, k === 'bredde' ? B : 1e13, 'Pressa'); if (t.retning !== undefined) { punkt(t.retning, 1e3, 'Retningen'); if (!(Math.hypot(...t.retning) > 1e-6)) nei('Pressa vet ikke hvilken vei den skal.'); } }
      else nei('Scenen har en ting som ikke finnes.');
    }
  }
  function ledd(l, hva) {
    for (const j of liste(l, TAK.ledd, hva)) {
      obj(j, hva); if (j.lengde !== undefined) tall(j.lengde, 0, L * 3, 'Et tau'); if (j.k !== undefined) tall(j.k, 1e-6, 1e13, 'En fjær'); if (j.fart !== undefined) tall(j.fart, -60, 60, 'En motor'); if (j.maks !== undefined) tall(j.maks, 0, 1e13, 'En motor'); for (const k of ['ai', 'bi']) if (j[k] !== undefined) tall(j[k], 0, 1e9, 'Et ledd');
      if (j.type === 'tau') { if (j.ai !== undefined || j.bi !== undefined) { punkt(j.la, L * 2, 'Et tau'); punkt(j.lb, L * 2, 'Et tau'); } else { punkt(j.a, L, 'Et tau'); punkt(j.b, L, 'Et tau'); } } else if (j.type === 'bolt' || j.type === 'feste') punkt([j.x, j.y], L, 'En bolt'); else nei('Et ledd er av en type som ikke finnes.');
    }
  }
}
