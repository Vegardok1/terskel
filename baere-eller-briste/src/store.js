// Lagring. Alt skrives først i nettleseren og så til kontoen din (db) når den finnes. Mister vi nettet, får nei
// eller lukker siden, ligger arbeidet her og sendes neste gang. Det du deler, ligger i egne dokumenter som andre
// kan lese, men bare du kan skrive. Det andre har skrevet, er ukjente data og vaskes alltid (se share.js).
//
// Dokumentene:
//   data/users/<id>/k-<nøkkel>              { n, h, v }                privat: framgang, innstillinger …
//   data/users/<id>/lister/bygg/<bygg>      { n, navn, tid, bilde, c } privat: byggverkene, ett dokument hver
//   data/users/<id>/lister/biter/…          { v }                      privat: scener og store verdier i biter
//   oppdrag/<id>                            { o_<kort>: { navn, tid, bilde } }, og oppdrag/<id>/ting/<kort> { v, tid }
//   topp/<id>                               { m_<oppdrag>: kg, t_<oppdrag>: tid }, og topp/<id>/losning/<oppdrag> { v, kg, tid }
// n er et nummer per lagring, h er numrene den bygger på, nyest først. Da ser vi når to maskiner har skrevet samtidig.
import { ren, rentBilde, vaskOppdrag, vaskScene, sjekkOppdrag } from './share.js';

export class LagerFeil extends Error { constructor(m, kode = 'feil', mer) { super(m); this.name = 'LagerFeil'; this.kode = kode; Object.assign(this, mer); } }
// Henter en evne fra claude.ai. Gir null når den mangler, og kaster aldri. Kan bruke lang tid, så sett alltid en frist.
export async function bruk(navn, claude = globalThis.claude) { try { return (typeof claude?.use === 'function' && await claude.use(navn)) || null; } catch { return null; } }
export const frist = (p, ms, sen = null) => { let t; return Promise.race([p, new Promise(r => { t = setTimeout(() => r(sen), ms); })]).finally(() => clearTimeout(t)); };
const vent = ms => new Promise(r => setTimeout(r, ms));

const BIT = 100000, MAKS = 2000000, DELTMAKS = 100000, SEN = Symbol('sen'), SLAG = ['k', 'b', 'd', 't'], ALDER = 60, DODE = new Set(['revoked', 'not_granted', 'capability_disabled', 'capability_removed']), NEI = new Set([...DODE, 'invalid_argument', 'transform_error', 'quota_exceeded']);
const MELDING = { quota_exceeded: 'Det er ikke plass til mer her. Slett noe og prøv igjen.', invalid_argument: 'Du har ikke lov til å dele på denne siden. Kopier koden og send den i stedet.', resource_exhausted: 'Det gikk litt fort. Vent et øyeblikk og prøv igjen.' };
let sistStempel = 0; const stempel = () => (sistStempel = Math.max(sistStempel + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000)));
const nyId = () => { const u = new Uint8Array(6); globalThis.crypto.getRandomValues(u); return Date.now().toString(36) + [...u].map(b => (b % 36).toString(36)).join(''); };
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v), tidspunkt = t => (typeof t === 'number' && t > 0 ? Math.min(t, Date.now()) : 0), kodeAv = e => e?.code || e?.kode || 'unavailable';
const tekst = v => JSON.stringify(v ?? null).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); // bare ASCII, så lengden er størrelsen
const kod = (s, lov, tegn) => { let r = ''; for (const c of String(s)) r += lov.test(c) ? c : [...new TextEncoder().encode(c)].map(b => tegn + b.toString(16).padStart(2, '0')).join(''); if (r.length > 160) { let h = 2166136261; for (const c of r) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; r = r.slice(0, 140) + tegn + 'z' + h.toString(36); } return r; };
const segm = s => kod(s, /[A-Za-z0-9_-]/, '+'), felt = s => kod(s, /[A-Za-z0-9]/, '_'); // nøkkel → lovlig navn i en sti, og oppdrag → lovlig feltnavn

// Tre-veis fletting: b er det begge startet fra, m er mitt, d er deres. Det bare én har endret, blir med. Har begge
// endret det samme, vinner det beste resultatet når det er stjerner, ellers det nyeste.
export function flett(b, m, d, minErNyest = true) {
  const likt = (x, y) => x === y || JSON.stringify(x) === JSON.stringify(y), har = (o, k) => Object.hasOwn(o, k); if (likt(m, d)) return m;
  if (b !== undefined) { if (likt(m, b)) return d; if (likt(d, b)) return m; } if (!obj(m) || !obj(d)) return minErNyest ? m : d;
  if (typeof m.stjerner === 'number' && typeof d.stjerner === 'number') return m.stjerner !== d.stjerner ? (m.stjerner > d.stjerner ? m : d) : m.h ? ((m.kg ?? 0) >= (d.kg ?? 0) ? m : d) /* konkurranser: størst vinner */ : (m.kg ?? Infinity) <= (d.kg ?? Infinity) ? m : d;
  const B = obj(b) ? b : {}, r = {}; for (const k of new Set([...Object.keys(m), ...Object.keys(d)])) {
    if (k === '__proto__') continue; const o = har(B, k) ? B[k] : undefined; if (har(m, k) && har(d, k)) { r[k] = flett(o, m[k], d[k], minErNyest); continue; }
    const v = har(m, k) ? m[k] : d[k]; if (o === undefined || !likt(v, o)) r[k] = v; // den andre har slettet det, og da blir det borte hvis det ellers er urørt
  } return r;
}
// Bygger kontoens utgave på den vi sendte sist? Er den ikke det, ble vår skrevet over, og må flettes inn på nytt.
const bygger = (s, n) => !n || s.n === n || s.h.includes(n) || (s.h.length >= ALDER && n < s.h.at(-1));
const flettT = (b, m, d, ny) => tekst(flett(b === undefined ? undefined : JSON.parse(b), JSON.parse(m), JSON.parse(d), ny));

// ---------- i nettleseren ----------
class Boks { // localStorage når den virker, ellers minnet
  constructor(l) { this.m = new Map(); this.l = null; try { l ??= globalThis.localStorage; l.setItem('beb:?', '1'); l.removeItem('beb:?'); this.l = l; } catch { /* sperret: bare minnet */ } }
  les(k) { try { const s = this.m.has(k) ? this.m.get(k) : this.l?.getItem('beb:' + k); return s ? JSON.parse(s) : null; } catch { return null; } }
  skriv(k, v) { // gir false når det bare fikk plass i minnet
    const s = JSON.stringify(v), prov = () => { try { this.l.setItem('beb:' + k, s); this.m.delete(k); return true; } catch { return false; } };
    if (this.l) { if (prov()) return true; for (const q of this._kanHentes(k)) { this.slett(q); if (prov()) return true; } } this.m.set(k, s); return false;
  }
  _kanHentes(k) { return this.nokler('').filter(q => /:b:/.test(q) && q !== k).map(q => [q, this.les(q)]).filter(([, r]) => r && !r.d).sort((a, b) => a[1].tid - b[1].tid).map(q => q[0]); } // byggverk som også ligger på kontoen, eldste først
  slett(k) { this.m.delete(k); try { this.l?.removeItem('beb:' + k); } catch { /* sperret */ } }
  nokler(foran) { const r = new Set(this.m.keys()); try { for (let i = 0; i < (this.l?.length || 0); i++) { const k = this.l.key(i); if (k?.startsWith('beb:')) r.add(k.slice(4)); } } catch { /* sperret */ } return [...r].filter(k => k.startsWith(foran)); }
}

// ---------- på kontoen ----------
class Sky {
  constructor(db) { this.db = db; this.dod = false; }
  async kall(f, ms = 9000) { // ett forsøk til når det er noe forbigående
    for (let i = 0; ; i++) {
      if (this.dod) throw { code: 'revoked' }; let k; try { const r = await frist(f(), ms, SEN); if (r !== SEN) return r; k = 'sen'; } catch (e) { k = e?.code || 'unavailable'; }
      if (DODE.has(k)) this.dod = true; if (i || k === 'sen' || k === 'resource_exhausted' || NEI.has(k)) throw { code: k }; await vent(200 + Math.random() * 600);
    }
  }
  // d: innholdet eller null. sikker: svaret kommer fra kontoen, ikke fra en gammel kopi.
  async les(sti, ms) { const s = await this.kall(() => this.db.doc(sti).get(), ms); return { d: s?.exists ? s.data() : null, sikker: !!s && !s.metadata?.fromCache }; }
  skriv(sti, v) { return this.kall(() => this.db.doc(sti).set(v)); }
  slett(sti) { return this.kall(() => this.db.doc(sti).delete()); }
  async liste(q, ms) { const s = await this.kall(() => q(this.db).get(), ms); return { docs: s.docs.filter(d => d.exists !== false).map(d => ({ id: d.id, d: d.data() })).filter(x => obj(x.d)), sikker: !s.metadata?.fromCache }; }
  // Bytt bare disse feltene i et dokument, og lag det hvis det ikke finnes. Resten av dokumentet er i fred.
  async felter(sti, v) {
    for (let i = 0; i < 3; i++) {
      const s = await this.les(sti); if (s.d) { await this.kall(() => this.db.doc(sti).update(v)); return; } if (!s.sikker) throw { code: 'unavailable' };
      await this.skriv(sti, { v: 1, ...v }); await vent(50 + Math.random() * 150); const e = await this.les(sti); if (e.d && Object.keys(v).every(k => e.d[k] !== undefined)) return; // ellers laget en annen fane det samtidig: legg til i dens
    } throw { code: 'unavailable' };
  }
  // Lange tekster ligger i biter med lagringsnummeret i navnet, så en halvferdig lagring aldri ødelegger den forrige.
  async skrivBiter(rot, navn, n, v) { const c = Math.ceil(v.length / BIT); for (let i = 0; i < c; i++) await this.skriv(`${rot}/${navn}~${n.toString(36)}~${i}`, { v: v.slice(i * BIT, (i + 1) * BIT) }); return c; }
  async lesBiter(rot, navn, n, c, ms) { if (!(c > 0 && c <= MAKS / BIT)) throw { code: 'skadet' }; const r = await Promise.all(Array.from({ length: c }, (_, i) => this.les(`${rot}/${navn}~${n.toString(36)}~${i}`, ms))); if (r.some(x => typeof x.d?.v !== 'string')) throw { code: 'skadet' }; return r.map(x => x.d.v).join(''); }
  async slettBiter(rot, navn, n, c) { for (let i = 0; i < Math.min(c || 0, MAKS / BIT); i++) await this.slett(`${rot}/${navn}~${n.toString(36)}~${i}`).catch(() => {}); }
}

export class Lager {
  // Kommer tilbake innen vent ms. Svarer claude.ai senere enn det, kobler lageret seg til da, og lytterne får vite det.
  static async apne({ claude, lagring, vent: ms = 3500, modul, sider = globalThis } = {}) {
    const L = new Lager(); Object.assign(L, { boks: new Boks(lagring), modul, sky: null, uid: null, bruker: null, skriver: false, melding: null, _meg: null, _sist: new Map(), _lest: new Set(), _tid: new Map(), _feil: new Map(), _ko: new Map(), _lyttere: new Set(), _apen: false });
    L.antatt = L.boks.les('hvem'); L.koblet = L._koble(claude).catch(() => {}); await frist(L.koblet, ms); L._apen = true; const d = sider.document;
    if (d?.addEventListener) { d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'hidden') L.skyll(); else { L._lest.clear(); L._dyttAlt(); } }); sider.addEventListener?.('pagehide', () => L.skyll()); sider.addEventListener?.('online', () => { L._feil.clear(); L._dyttAlt(); }); } return L;
  }
  async _koble(claude) {
    const [db, user] = await Promise.all([bruk('db', claude), bruk('user', claude)]), spor = f => (user ? frist(Promise.resolve().then(f).catch(() => null), 5000) : null); this.bruker = user;
    const [me, id, kan] = await Promise.all([spor(() => user.me()), spor(() => user.id()), spor(() => user.can('data.write'))]); this._kan = kan; if (id || me?.name) this._meg = { navn: ren(me?.name, 40) || 'Du' };
    if (db) this.sky = new Sky(db); if (db && id) { this.skriver = kan !== false; this._bli(id); } if (this._apen) this._si('koblet');
  }
  // Nå vet vi hvem det er. Det som ble laget her før vi visste det, blir med over til kontoen.
  _bli(id) {
    const B = this.boks, samme = this.antatt === id; this.uid = id;
    for (const q of B.nokler('lokal:')) {
      const r = B.les(q), k = `u.${id}${q.slice(5)}`, g = B.les(k); B.slett(q); if (!r) continue;
      if (q.startsWith('lokal:k:')) B.skriv(k, g ? { n: stempel(), v: flettT(r.fra === id ? r.b : undefined, r.v, g.v, r.n >= g.n), s: g.s, b: g.d ? g.b : g.v, d: 1 } : { n: r.n, v: r.v, d: 1 });
      else if (!r.slettet || samme) B.skriv(k, { ...r, s: samme ? r.s : undefined });
    } this.antatt = id; B.skriv('hvem', id); this._dyttAlt();
  }
  get _ns() { return this.uid ? `u.${this.uid}` : 'lokal'; }
  get meg() { return this._meg; }
  get delt() { return !!(this.sky && !this.sky.dod && this.uid && this.skriver); }
  get sted() { return this.delt ? 'konto' : this.boks.l ? 'nettleser' : 'minne'; } // hvor det du lager, havner nå
  lytt(f) { this._lyttere.add(f); return () => this._lyttere.delete(f); } // f('koblet' | 'melding')
  _si(hva) { for (const f of this._lyttere) try { f(hva); } catch { /* lytterens sak */ } }
  _meld(m) { if (m !== this.melding) { this.melding = m; this._si('melding'); } }
  _les(slag, k) { return this.boks.les(`${this._ns}:${slag}:${k}`) || (!this.uid && this.antatt ? this.boks.les(`u.${this.antatt}:${slag}:${k}`) : null); }
  _skriv(slag, k, r) { if (!this.boks.skriv(`${this._ns}:${slag}:${k}`, r) && !this.delt && this.boks.l) this._meld('Nettleseren har ikke plass til å huske dette. Kopier koden hvis du vil ta vare på det.'); }
  _glem(slag, k) { this.boks.slett(`${this._ns}:${slag}:${k}`); }
  _alle(slag) { const N = [`${this._ns}:${slag}:`]; if (!this.uid && this.antatt) N.push(`u.${this.antatt}:${slag}:`); return [...new Set(N.flatMap(n => this.boks.nokler(n).map(q => q.slice(n.length))))]; }

  // Sendinger: én om gangen per ting, litt etter siste endring, og på nytt med lengre og lengre pauser når det svikter.
  _planlegg(slag, k, ms = 700) { if (!this.delt) return; const q = slag + ':' + k; clearTimeout(this._tid.get(q)); this._tid.set(q, setTimeout(() => this._dytt(slag, k).catch(() => {}), ms)); }
  _dytt(slag, k) {
    const q = slag + ':' + k; clearTimeout(this._tid.get(q)); this._tid.delete(q); if (!this.delt) return Promise.reject({ code: 'unavailable' }); const jobb = { k: this._dyttVerdi, b: this._dyttBygg, d: this._dyttDelt, t: this._dyttTopp }[slag];
    const p = (this._ko.get(q) || Promise.resolve()).catch(() => {}).then(() => jobb.call(this, k)).then(() => { this._feil.delete(q); }, e => { this._svikt(slag, k, q, kodeAv(e)); throw e; });
    this._ko.set(q, p); p.catch(() => {}).then(() => { if (this._ko.get(q) === p) this._ko.delete(q); }); return p;
  }
  _svikt(slag, k, q, kode) { // sier kontoen nei, blir alt liggende i nettleseren
    if (kode === 'quota_exceeded') this._meld(MELDING.quota_exceeded); else if (kode === 'invalid_argument') { if (this._kan !== true) { this.skriver = false; this._si('koblet'); } }
    else if (!NEI.has(kode) && kode !== 'fullt') { const i = this._feil.get(q) || 0; if (i < 5) { this._feil.set(q, i + 1); this._planlegg(slag, k, [4e3, 15e3, 6e4, 18e4, 6e5][i]); } }
  }
  _venter() { return SLAG.flatMap(s => this._alle(s).filter(k => this._les(s, k)?.d).map(k => [s, k])); }
  _dyttAlt() { return this.delt ? Promise.allSettled(this._venter().map(q => this._dytt(...q))) : Promise.resolve([]); }
  // Send alt som venter, nå. Gir true når alt er trygt på kontoen.
  async skyll() { await this._dyttAlt(); return this.delt && !this._venter().length; }

  // ---------- framgang og innstillinger ----------
  async hent(nokkel, ellers = null) { const k = segm(nokkel); await this._oppdater(k); const r = this._les('k', k); this._sist.set(k, r ? r.v : null); return r ? JSON.parse(r.v) : ellers; }
  // Ferdig når det er trygt i nettleseren. Kontoen følger etter av seg selv.
  async sett(nokkel, verdi) {
    const k = segm(nokkel), r = this._les('k', k), sist = this._sist.get(k), min = tekst(verdi); let v = min;
    if (r && sist !== undefined && sist !== r.v) v = flettT(sist ?? undefined, min, r.v, true); // en annen fane eller maskin har endret det siden du leste
    this._sist.set(k, min); if (r && r.v === v) return; const ny = { n: stempel(), v, d: 1 };
    if (r) { ny.s = r.s; const b = r.d ? r.b : r.v; if (b !== undefined && (r.s || !this.uid)) ny.b = b; if (!this.uid) ny.fra = r.fra ?? this.antatt; } this._skriv('k', k, ny); this._planlegg('k', k);
  }
  // undefined: vet ikke hva kontoen har. null: den har ingenting.
  async _skyVerdi(k, ms) { const s = await this.sky.les(`data/users/${this.uid}/k-${k}`, ms), d = s.d; if (!s.sikker) return undefined; if (!d || typeof d.n !== 'number') return null; return { n: d.n, h: Array.isArray(d.h) ? d.h : [], c: d.c || 0, v: d.c ? await this.sky.lesBiter(`data/users/${this.uid}/lister/biter`, 'k-' + k, d.n, d.c, ms) : d.v }; }
  async _oppdater(k) {
    if (!this.sky || !this.uid || this._lest.has(k)) return; let s; try { s = await this._skyVerdi(k, 4500); } catch { return; } if (s === undefined) return; this._lest.add(k); const r = this._les('k', k);
    if (!s) { if (r && !r.d) { this._skriv('k', k, { n: r.n, v: r.v, d: 1 }); this._planlegg('k', k); } return; } if (r && (s.n === r.s || s.n === r.n)) return;
    const ok = bygger(s, r?.s), v = !r || (!r.d && ok) ? s.v : flettT(ok ? r.b : undefined, r.v, s.v, r.n >= s.n); if (v === s.v) this._skriv('k', k, { n: s.n, v, s: s.n }); else { this._skriv('k', k, { n: stempel(), v, s: s.n, b: s.v, d: 1 }); this._planlegg('k', k); }
  }
  async _dyttVerdi(k) {
    const sti = `data/users/${this.uid}/k-${k}`, rot = `data/users/${this.uid}/lister/biter`;
    for (let runde = 0; runde < 8; runde++) {
      const r = this._les('k', k); if (!r?.d) return; if (r.v.length > MAKS) throw { code: 'transform_error' }; const s = await this._skyVerdi(k); if (s === undefined) throw { code: 'unavailable' };
      let { n, v } = r; if (s && s.n !== r.s && s.n !== n) { v = flettT(bygger(s, r.s) ? r.b : undefined, r.v, s.v, r.n >= s.n); n = v === s.v ? s.n : stempel(); }
      if (s?.n !== n) {
        const c = v.length > BIT ? await this.sky.skrivBiter(rot, 'k-' + k, n, v) : 0, h = s ? [s.n, ...s.h].slice(0, ALDER) : []; await this.sky.skriv(sti, c ? { n, h, c } : { n, h, v }); if (s?.c) await this.sky.slettBiter(rot, 'k-' + k, s.n, s.c);
        const e = await this._skyVerdi(k).catch(() => undefined); // skrev noen andre i samme øyeblikk?
        if (e && e.n !== n) {
          const v2 = e.h.includes(n) ? e.v : flettT(s ? s.v : undefined, v, e.v, n >= e.n), l = this._les('k', k), v3 = l.n === r.n ? v2 : flettT(r.v, l.v, v2, true); // bygger den ikke på vår, ble vår borte: flett og skriv igjen
          this._skriv('k', k, v3 === e.v ? { n: e.n, v: e.v, s: e.n } : { n: stempel(), v: v3, s: e.n, b: e.v, d: 1 }); await vent(Math.random() * 300); continue;
        }
      }
      const l = this._les('k', k); if (l.n === r.n) { this._skriv('k', k, { n, v, s: n }); clearTimeout(this._tid.get('?' + k)); this._tid.set('?' + k, setTimeout(() => { this._lest.delete(k); this._oppdater(k); }, 5000 + Math.random() * 4000)); return; } this._skriv('k', k, { n: stempel(), v: flettT(r.v, l.v, v, true), s: n, b: v, d: 1 }); // du endret noe mens vi sendte. Over: se etter en gang til litt senere, i tilfelle en annen skrev rett etter oss
    } throw { code: 'unavailable' };
  }

  // ---------- byggverk ----------
  get _bygg() { return `data/users/${this.uid}/lister/bygg`; }
  get _biter() { return `data/users/${this.uid}/lister/biter`; }
  // scene lagres som den er. bilde: dataURL, Blob eller lerret, og blir krympet. Med id skrives det over et du har.
  async lagreBygg({ id, navn, scene, bilde }) {
    const i = /^[a-z0-9-]{4,60}$/.test(id || '') ? id : nyId(), g = this._les('b', i), r = { id: i, navn: ren(navn, 60) || 'Uten navn', tid: Date.now(), bilde: null, scene: tekst(scene), n: stempel(), s: g?.s, d: 1 }; this._skriv('b', i, r); // trygt først, bildet etterpå
    const b = bilde ? await liteBilde(bilde, 12000) : g?.bilde; if (b) this._skriv('b', i, Object.assign(r, { bilde: b, n: stempel() })); this._planlegg('b', i, 60); return i;
  }
  async byggverk() {
    const lok = new Map(this._alle('b').map(k => [k, this._les('b', k)]).filter(([, r]) => r)), ut = new Map(); let s = null; if (this.sky && this.uid) s = await this.sky.liste(db => db.collection(this._bygg), 6000).catch(() => null);
    if (s) for (const { id, d } of s.docs) if (typeof d.n === 'number') ut.set(id, { id, navn: ren(d.navn, 60) || 'Uten navn', tid: tidspunkt(d.tid), bilde: rentBilde(d.bilde) });
    for (const [k, r] of lok) { if (r.slettet) ut.delete(k); else if (r.d || !s || (!s.sikker && !ut.has(k))) ut.set(k, { id: k, navn: r.navn, tid: r.tid, bilde: rentBilde(r.bilde) }); else if (s.sikker && !ut.has(k) && !this._les('b', k)?.d) this._glem('b', k); } // slettet på en annen maskin
    return [...ut.values()].sort((a, b) => b.tid - a.tid);
  }
  // { id, navn, tid, bilde, scene } eller null
  async hentBygg(id) {
    id = String(id); let r = this._les('b', id); if (r?.slettet || !/^[a-z0-9-]{4,60}$/.test(id)) return null;
    if (this.sky && this.uid && !r?.d) try { const { d } = await this.sky.les(`${this._bygg}/${id}`, 5000); if (d && d.n !== r?.s) { r = { id, navn: ren(d.navn, 60) || 'Uten navn', tid: tidspunkt(d.tid), bilde: rentBilde(d.bilde), scene: await this.sky.lesBiter(this._biter, id, d.n, d.c), n: d.n, s: d.n }; this._skriv('b', id, r); } } catch { /* den lokale får duge */ }
    try { return r ? { id, navn: r.navn, tid: r.tid, bilde: r.bilde, scene: JSON.parse(r.scene) } : null; } catch { return null; }
  }
  async slettBygg(id) { const r = this._les('b', id); if (!this.uid && !this.antatt) return this._glem('b', id); this._skriv('b', id, { id, slettet: 1, tid: 0, s: r?.s, n: stempel(), d: 1 }); this._planlegg('b', id, 60); }
  async _dyttBygg(id) {
    const r = this._les('b', id); if (!r?.d) return; const sti = `${this._bygg}/${id}`, m = await this.sky.les(sti), g = m.d; if (!g && !m.sikker) throw { code: 'unavailable' };
    if (r.slettet) { if (g) { await this.sky.slett(sti); await this.sky.slettBiter(this._biter, id, g.n, g.c); } if (this._les('b', id)?.n === r.n) this._glem('b', id); return; }
    if (r.scene.length > MAKS) { this._meld('Et av byggverkene er for stort for kontoen. Det ligger bare i denne nettleseren.'); throw { code: 'transform_error' }; }
    if (g && g.n !== r.s && g.n !== r.n) { const k = nyId(), n = stempel(), c = await this.sky.skrivBiter(this._biter, k, n, await this.sky.lesBiter(this._biter, id, g.n, g.c)); await this.sky.skriv(`${this._bygg}/${k}`, { ...g, n, c, navn: ren(g.navn, 40) + ' (fra annen enhet)' }); } // endret to steder: behold begge
    if (g?.n !== r.n) { const c = await this.sky.skrivBiter(this._biter, id, r.n, r.scene); await this.sky.skriv(sti, { n: r.n, navn: r.navn, tid: r.tid, bilde: r.bilde || null, c }); if (g) await this.sky.slettBiter(this._biter, id, g.n, g.c); }
    const l = this._les('b', id); if (!l) return; if (l.n === r.n) this._skriv('b', id, { ...l, s: r.n, d: 0 }); else { this._skriv('b', id, { ...l, s: r.n }); this._planlegg('b', id, 60); }
  }

  // ---------- det du deler ----------
  async _navn(ider) { const p = this.bruker && ider.length ? await frist(Promise.resolve().then(() => this.bruker.profiles(ider)).catch(() => null), 4000) : null; return id => ren(p?.[id]?.name, 40) || 'Noen'; } // navn slås opp hver gang, og lagres aldri
  _nektet(e) { const k = kodeAv(e); return e instanceof LagerFeil ? e : new LagerFeil(MELDING[k] || (DODE.has(k) ? MELDING.invalid_argument : 'Fikk ikke kontakt. Prøv igjen om litt.'), k); }
  // Alt som er delt, nyeste først. av er navnet på den som delte (fra kontoen, ikke fra oppdraget).
  async oppdrag() {
    const ut = []; let s = null; if (this.sky) s = await this.sky.liste(db => db.collection('oppdrag').limit(500), 7000).catch(() => null);
    for (const { id: hvem, d } of s?.docs || []) { let n = 0; for (const [k, o] of Object.entries(d)) if (/^o_[a-z0-9]{6,30}$/.test(k) && obj(o) && n++ < 60) ut.push({ id: `${hvem}~${k.slice(2)}`, navn: ren(o.navn, 60) || 'Uten navn', hvem, tid: tidspunkt(o.tid), bilde: rentBilde(o.bilde, 9000) }); }
    ut.sort((a, b) => b.tid - a.tid); ut.length = Math.min(ut.length, 300); const navn = await this._navn([...new Set(ut.map(o => o.hvem))]), har = new Set(ut.map(o => o.id));
    if (this.uid) for (const k of this._alle('d')) { const r = this._les('d', k), id = `${this.uid}~${k}`; if (r && !har.has(id)) ut.unshift({ id, navn: r.navn, hvem: this.uid, tid: r.tid, bilde: r.bilde, venter: true }); }
    return ut.map(({ hvem, ...o }) => ({ ...o, av: hvem === this.uid ? this._meg?.navn || 'Du' : navn(hvem), meg: hvem === this.uid }));
  }
  // Gir id-en når det er delt. Kaster LagerFeil med en norsk setning når det ikke gikk. Er kode 'venter', sendes det av seg selv senere.
  async delOppdrag(oppdrag, bilde) {
    let o; try { o = vaskOppdrag(oppdrag); } catch (e) { throw new LagerFeil(e.message, 'ugyldig'); } const f = await sjekkOppdrag(o, this.modul); if (f) throw new LagerFeil(f, 'ugyldig'); if (!this.delt) throw new LagerFeil('Her kan du ikke dele med andre. Kopier koden og send den i stedet.', 'ikke-delt');
    const v = tekst(o); if (v.length > DELTMAKS) throw new LagerFeil('Oppdraget er for stort til å deles.', 'stor'); const k = this._alle('d').find(k => this._les('d', k)?.v === v) || nyId(), id = `${this.uid}~${k}`; this._skriv('d', k, { v, navn: o.navn, tid: Date.now(), bilde: bilde ? await liteBilde(bilde, 9000) : null, d: 1 });
    try { await this._dytt('d', k); return id; } catch (e) { if (NEI.has(kodeAv(e)) || kodeAv(e) === 'fullt') { this._glem('d', k); throw this._nektet(e); } throw new LagerFeil('Ingen kontakt akkurat nå. Oppdraget er lagret, og blir delt når nettet er tilbake.', 'venter', { id }); }
  }
  async _dyttDelt(k) {
    const r = this._les('d', k); if (!r?.d) return; const u = `oppdrag/${this.uid}`, s = await this.sky.les(u); if (s.d && JSON.stringify(s.d).length + (r.bilde?.length || 0) > 230000) throw new LagerFeil('Du har delt så mye som det er plass til. Slett et av oppdragene dine først.', 'fullt');
    await this.sky.skriv(`${u}/ting/${k}`, { v: r.v, tid: r.tid }); await this.sky.felter(u, { ['o_' + k]: { navn: r.navn, tid: r.tid, bilde: r.bilde || null } }); this._glem('d', k);
  }
  // Et ferdig vasket og kontrollert oppdrag, eller null når det ikke finnes lenger.
  async hentOppdrag(id) {
    const m = /^([\w.~:@+-]{1,190})~([a-z0-9]{6,30})$/.exec(String(id)); if (!m) return null; let v = m[1] === this.uid ? this._les('d', m[2])?.v : null;
    if (!v) { if (!this.sky) return null; let s; try { s = await this.sky.les(`oppdrag/${m[1]}/ting/${m[2]}`); } catch (e) { throw this._nektet(kodeAv(e) === 'invalid_argument' ? null : e); } v = s.d?.v; if (typeof v !== 'string') return null; }
    let o; try { if (v.length > DELTMAKS * 2) throw 0; o = vaskOppdrag(JSON.parse(v)); } catch { throw new LagerFeil('Oppdraget er ødelagt.', 'ugyldig'); } const f = await sjekkOppdrag(o, this.modul); if (f) throw new LagerFeil(f, 'ugyldig'); o.id = String(id); return o;
  }
  // Tar bort noe du har delt. Eieren av siden kan også ta bort det andre har delt.
  async slettOppdrag(id) { const m = /^([\w.~:@+-]{1,190})~([a-z0-9]{6,30})$/.exec(String(id)); if (!m) return; if (m[1] === this.uid) this._glem('d', m[2]); if (!this.sky) return; try { const u = `oppdrag/${m[1]}`; if ((await this.sky.les(u)).d) await this.sky.kall(() => this.sky.db.doc(u).update({ ['o_' + m[2]]: null })); await this.sky.slett(`${u}/ting/${m[2]}`); } catch (e) { throw this._nektet(e); } }

  // ---------- topplista ----------
  // Lettest først. hvem er en id til hentLosning, aldri noe å vise fram.
  async toppliste(oppdragId) {
    const f = felt(oppdragId), rader = new Map(), s = this.sky ? await this.sky.liste(db => db.collection('topp').where('m_' + f, '>', 0).orderBy('m_' + f).limit(100), 7000).catch(() => null) : null; for (const { id, d } of s?.docs || []) { const kg = d['m_' + f]; if (typeof kg === 'number' && kg > 0 && kg < 1e12) rader.set(id, { kg, tid: tidspunkt(d['t_' + f]), hvem: id }); }
    const min = (await this.hent('topp'))?.[oppdragId], jeg = this.uid || 'meg'; if (min?.kg > 0 && !(rader.get(jeg)?.kg <= min.kg)) rader.set(jeg, { kg: min.kg, tid: min.tid, hvem: jeg }); const navn = await this._navn([...rader.keys()].filter(i => i !== jeg));
    return [...rader.values()].sort((a, b) => a.kg - b.kg || a.tid - b.tid).slice(0, 100).map(r => ({ navn: r.hvem === jeg ? this._meg?.navn || 'Du' : navn(r.hvem), kg: r.kg, tid: r.tid, meg: r.hvem === jeg, hvem: r.hvem }));
  }
  // Teller bare når det er lettere enn det du har fra før. Kaster aldri. Gir { kg: din beste, ny, delt: andre ser den nå }
  meldInn(oppdragId, kg, scene) { const p = (this._innmelding || Promise.resolve()).then(() => this._meldInn(String(oppdragId), kg, scene)); this._innmelding = p.catch(() => {}); return p; }
  async _meldInn(id, kg, scene) {
    const alle = await this.hent('topp', {}) || {}, gammel = Object.hasOwn(alle, id) ? alle[id] : null; if (!(kg > 0 && kg < 1e12) || gammel?.kg <= kg) return { kg: gammel?.kg ?? null, ny: false, delt: false };
    const f = felt(id), tid = Date.now(); let v = null; try { v = tekst(vaskScene(scene)); if (v.length > DELTMAKS) v = null; } catch { /* uten løsning går det også */ } await this.sett('topp', { ...alle, [id]: { kg, tid, stjerner: 0 } }); this._skriv('t', f, { kg, tid, v, d: 1 });
    let delt = false; if (this.delt) try { delt = await frist(this._dytt('t', f).then(() => true), 9000, false); } catch { /* sendes senere */ } return { kg, ny: true, delt };
  }
  async _dyttTopp(f) {
    const r = this._les('t', f); if (!r?.d) return; const u = `topp/${this.uid}`, s = await this.sky.les(u);
    if (!(s.d?.['m_' + f] <= r.kg)) { if (r.v) await this.sky.skriv(`${u}/losning/${f}`, { v: r.v, kg: r.kg, tid: r.tid }); await this.sky.felter(u, { ['m_' + f]: r.kg, ['t_' + f]: r.tid }); } const l = this._les('t', f); if (l && l.tid === r.tid && l.kg === r.kg) this._glem('t', f);
  }
  // Byggverket bak en rad på topplista (hvem fra raden), vasket. null når det ikke finnes. Kjør det om igjen for å se om tallet stemmer.
  async hentLosning(oppdragId, hvem) { if (!this.sky || !/^[\w.~:@+-]{1,190}$/.test(String(hvem))) return null; try { const { d } = await this.sky.les(`topp/${hvem}/losning/${felt(oppdragId)}`); return typeof d?.v === 'string' && d.v.length <= DELTMAKS * 2 ? vaskScene(JSON.parse(d.v)) : null; } catch { return null; } }
}

// Krymper et bilde til en dataURL på høyst maks tegn. Gir null når det ikke går (for eksempel uten nettleser).
export async function liteBilde(b, maks = 12000) {
  if (rentBilde(b, maks)) return b; try {
    let k = b; if (typeof b === 'string') { const m = /^data:(image\/(?:webp|png|jpeg));base64,(.+)$/s.exec(b); if (!m) return null; const s = atob(m[2]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); k = new Blob([u], { type: m[1] }); }
    if (typeof createImageBitmap !== 'function') return null; const i = await createImageBitmap(k), c = document.createElement('canvas'), x = c.getContext('2d');
    for (const [side, q] of [[360, .8], [280, .7], [200, .6], [140, .5], [96, .4]]) { const f = Math.min(1, side / Math.max(i.width, i.height)); c.width = Math.max(1, Math.round(i.width * f)); c.height = Math.max(1, Math.round(i.height * f)); x.drawImage(i, 0, 0, c.width, c.height); const u = c.toDataURL('image/webp', q); if (rentBilde(u, maks)) return u; }
  } catch { /* uten bilde går det også */ } return null;
}
