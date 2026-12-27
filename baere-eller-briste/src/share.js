// Deling som tekst: et byggverk eller et oppdrag blir en kort kode («BEB1.…») som kan limes inn hvor som helst.
// Her ligger også vaskingen: alt som kommer utenfra (koder, delte oppdrag, svar fra Claude) skrives av felt for felt
// til en ny, ren kopi. Ukjente felter blir borte, tall må være tall, og tekst kan aldri bli til HTML.
import * as G from './geom.js';
import { MATERIALER } from './materials.js';

const PREFIKS = 'BEB1.';
export const GRENSER = { kode: 60000, utpakket: 1500000, ting: 300, ledd: 300, ringer: 60, punkter: 3000, sum: 30000 };
export class KodeFeil extends Error { constructor(melding, kode = 'ugyldig') { super(melding); this.name = 'KodeFeil'; this.kode = kode; } }
const nei = m => { throw new KodeFeil(m); };

// ---------- vask ----------
// Ren tekst på én linje: ingen styretegn, ingen usynlige retningstegn, ingen vinkelparenteser.
export function ren(s, maks = 200) {
  if (typeof s !== 'string') return ''; const t = s.slice(0, maks * 8).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\uffff]/g, '').replace(/</g, '‹').replace(/>/g, '›').replace(/ +/g, ' ').trim();
  const c = [...t].filter(x => !/^[\ud800-\udfff]$/.test(x)); return c.length > maks ? c.slice(0, maks - 1).join('').trim() + '…' : c.join('');
}
// Et lite bilde som dataURL, eller null. Bare punktbilder: SVG kan inneholde kode.
export const rentBilde = (b, maks = 12000) => (typeof b === 'string' && b.length <= maks && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(b) ? b : null);
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v), har = (o, k) => o[k] !== undefined && o[k] !== null;
const tall = (v, lo, hi, hva) => (typeof v === 'number' && v >= lo && v <= hi ? v : nei(`${hva} er ikke et brukbart tall.`));
const punkt = (p, R, hva) => (Array.isArray(p) && p.length === 2 ? [tall(p[0], -R, R, hva), tall(p[1], -R, R, hva)] : nei(`${hva} mangler.`));
const matr = m => (typeof m === 'string' && Object.hasOwn(MATERIALER, m) ? m : nei('Materialet finnes ikke.'));
const heltall = v => (Number.isInteger(v) && v >= 0 && v < 1e6 ? v : 0);

function vaskFlate(f, R, tell) {
  if (!Array.isArray(f) || !f.length || f.length > GRENSER.ringer) nei('En av formene er ødelagt.');
  const ut = f.map(r => { if (!Array.isArray(r) || r.length < 3 || r.length > GRENSER.punkter) nei('En av formene er ødelagt.'); tell.n += r.length; if (tell.n > GRENSER.sum) nei('Det er for mange punkter.'); return r.map(p => punkt(p, R, 'Et punkt i en form')); });
  if (!(Math.abs(G.ringArea(ut[0])) > 1e-12 * R * R)) nei('En av formene er flat.'); return ut;
}
function vaskTing(o, B, tell) {
  if (!obj(o)) nei('En av tingene er ødelagt.'); const R = 50 * B, t = { type: o.type }, x = (k, lo, hi, hva) => { if (har(o, k)) t[k] = tall(o[k], lo, hi, hva); }; if (heltall(o.id)) t.id = o.id;
  if (o.type === 'del' || o.type === 'fast') { t.flate = vaskFlate(o.flate, R, tell); if (o.lokal) { t.lokal = 1; t.x = tall(o.x, -R, R, 'Plassen'); t.y = tall(o.y, -R, R, 'Plassen'); } x('a', -1e4, 1e4, 'Vinkelen'); if (o.type === 'fast') x('mu', 0, 3, 'Friksjonen'); if (o.type === 'del') { if (har(o, 'mat')) t.mat = matr(o.mat); x('t', 1e-6 * B, 10 * B, 'Tykkelsen'); if (o.uknuselig) t.uknuselig = 1; if (obj(o.tann)) t.tann = { z: Math.round(tall(o.tann.z, 3, 400, 'Tennene')), m: tall(o.tann.m, 1e-5 * B, B, 'Tennene'), f: tall(o.tann.f ?? 0, -1e4, 1e4, 'Tennene') }; } }
  else if (o.type === 'lodd' || o.type === 'kule') { t.x = tall(o.x, -R, R, 'Plassen'); t.y = tall(o.y, -R, R, 'Plassen'); t.kg = tall(o.kg, 1e-6, 1e9, 'Vekten'); x('a', -1e4, 1e4, 'Vinkelen'); x('str', 1e-4 * B, B, 'Størrelsen'); x('sprett', 0, .95, 'Spretten'); if (o.mag) t.mag = 1; if (o.loft) { t.loft = 1; if (typeof o.farge === 'string' && /^#[0-9a-f]{6}$/.test(o.farge)) t.farge = o.farge; } if (o.lokal) t.lokal = 1; if (o.form === 'kule') t.type = 'kule'; }
  else if (o.type === 'bil') { t.x = tall(o.x, -R, R, 'Plassen'); t.y = tall(o.y, -R, R, 'Plassen'); t.kg = tall(o.kg, 1e-6, 1e9, 'Vekten'); x('fart', -20 * B, 20 * B, 'Farten'); x('str', 1e-3 * B, 2 * B, 'Størrelsen'); }
  else if (o.type === 'presse') { t.x = tall(o.x, -R, R, 'Plassen'); t.y = tall(o.y, -R, R, 'Plassen'); x('bredde', 1e-4 * B, 2 * B, 'Bredden'); x('rate', 0, 1e13, 'Farten på pressa'); x('maks', 0, 1e13, 'Kraften'); if (har(o, 'retning')) { t.retning = punkt(o.retning, 1e3, 'Retningen'); if (!(Math.hypot(...t.retning) > 1e-6)) nei('Retningen mangler.'); } }
  else nei('En av tingene er av et ukjent slag.');
  if (o.laast) t.laast = 1; const m = ren(o.merke, 24), n = ren(o.navn, 30); if (m) t.merke = m; if (n) t.navn = n; return t;
}
function vaskLedd(o, B) {
  if (!obj(o)) nei('Et av leddene er ødelagt.'); const R = 50 * B, l = { type: o.type }, ref = Number.isInteger(o.ai);
  if (o.type === 'tau') { if (ref) { l.ai = heltall(o.ai); l.bi = heltall(o.bi); l.la = punkt(o.la, R, 'Tauet'); l.lb = punkt(o.lb, R, 'Tauet'); } else { l.a = punkt(o.a, R, 'Tauet'); l.b = punkt(o.b, R, 'Tauet'); } if (har(o, 'lengde')) l.lengde = tall(o.lengde, 1e-5 * B, 100 * B, 'Lengden på tauet'); if (har(o, 'k')) l.k = tall(o.k, 1e-6, 1e13, 'Stivheten i fjæra'); if (har(o, 'demp')) l.demp = tall(o.demp, 0, 1, 'Dempingen'); }
  else if (o.type === 'bolt' || o.type === 'feste') { l.x = tall(o.x, -R, R, 'Leddet'); l.y = tall(o.y, -R, R, 'Leddet'); if (o.lite) l.lite = 1; if (ref) { l.ai = heltall(o.ai); l.bi = heltall(o.bi); } if (o.type === 'bolt' && har(o, 'fart') && o.fart) { l.fart = tall(o.fart, -60, 60, 'Farten på motoren'); if (har(o, 'maks')) l.maks = tall(o.maks, 0, 1e13, 'Kraften i motoren'); } }
  else nei('Et av leddene er av et ukjent slag.'); if (o.laast) l.laast = 1; return l;
}
const vaskBit = (s, B, tell) => { const T = s.ting ?? [], L = s.ledd ?? []; if (!Array.isArray(T) || !Array.isArray(L)) nei('Innholdet er ødelagt.'); if (T.length > GRENSER.ting || L.length > GRENSER.ledd) nei('Det er for mange ting.'); return { ting: T.map(o => vaskTing(o, B, tell)), ledd: L.map(o => vaskLedd(o, B)) }; };

export function vaskScene(s, tell = { n: 0 }) {
  if (!obj(s) || !Array.isArray(s.ting)) nei('Her er det ikke noe byggverk.'); const bredde = tall(s.bredde ?? 1.2, .001, 1e4, 'Bredden'), ut = { v: 1, bredde, g: tall(s.g ?? 9.81, 0, 300, 'Tyngden'), t: tall(s.t ?? .01, 1e-6 * bredde, 10 * bredde, 'Tykkelsen'), mat: matr(s.mat ?? 'akryl') };
  if (s.bolt !== undefined) ut.bolt = tall(s.bolt, .2, 2, 'Boltene'); if (s.fri) ut.fri = 1; if (s.utenpaa) ut.utenpaa = 1; if (s.uvekt) ut.uvekt = 1; if (obj(s.vind)) ut.vind = { stoff: s.vind.stoff === 'vann' ? 'vann' : 'luft', fart: tall(s.vind.fart, .01, 100, 'Vinden') }; if (obj(s.hav)) ut.hav = { y: tall(s.hav.y, -1e3, 1e3, 'Vannet'), ...(s.hav.hoyde && { hoyde: tall(s.hav.hoyde, 0, 60, 'Bølgene') }), ...(s.hav.lengde && { lengde: tall(s.hav.lengde, 1e-3, 1e4, 'Bølgene') }) }; if (Array.isArray(s.penner)) ut.penner = s.penner.slice(0, 12).map(p => ({ ti: heltall(p?.ti), l: punkt(p?.l, 50 * bredde, 'Pennen') })); if (obj(s.skjelv)) ut.skjelv = { a: tall(s.skjelv.a, .01, 3, 'Skjelvet'), f: tall(s.skjelv.f, .2, 12, 'Skjelvet'), sek: tall(s.skjelv.sek, .5, 30, 'Skjelvet'), om: tall(s.skjelv.om ?? 0, 0, 10, 'Skjelvet') };
  return Object.assign(ut, vaskBit(s, bredde, tell));
}
export const VERKTOY = ['strek', 'frihand', 'boks', 'sirkel', 'kutt', 'bolt', 'feste', 'tau', 'fjaer', 'motor', 'tannhjul', 'magnet', 'ballong', 'baand'];
export function vaskOppdrag(o) {
  if (!obj(o) || !obj(o.scene)) nei('Her er det ikke noe oppdrag.'); const tell = { n: 0 }, scene = vaskScene({ ting: [], ...o.scene }, tell), B = scene.bredde, R = 50 * B, liste = (a, n) => (Array.isArray(a) ? a.slice(0, n) : []), bit = b => (obj(b) ? vaskBit(b, B, tell) : null); delete scene.v;
  const ut = { id: ren(o.id, 300).replace(/[^\w-]/g, '-').slice(-60) || 'uten-id', navn: ren(o.navn, 40) || 'Uten navn', kapittel: ren(o.kapittel, 40), tekst: ren(o.tekst, 280), hint: liste(o.hint, 5).map(h => ren(h, 220)).filter(Boolean), laer: ren(o.laer, 280), scene }; // lengdene er de samme som i sjekk()
  ut.mat = [...new Set(liste(o.mat, 20))].map(matr); ut.maksKg = har(o, 'maksKg') ? tall(o.maksKg, 1e-9, 1e12, 'Største vekt') : null; ut.verktoy = VERKTOY.filter(v => liste(o.verktoy, 20).includes(v)); if (!ut.verktoy.length) ut.verktoy = [...VERKTOY];
  if (Array.isArray(o.sone)) { if (o.sone.length !== 4) nei('Byggeområdet er ødelagt.'); ut.sone = o.sone.map(v => tall(v, -R, R, 'Byggeområdet')); } else ut.sone = null; ut.start = bit(o.start);
  ut.mal = liste(o.mal, 12).map(m => { if (!obj(m)) nei('Et av målene er ødelagt.'); const merke = () => ren(m.merke, 24) || nei('Et av målene peker ikke på noe.'), n = (k, lo, hi) => tall(m[k], lo, hi, 'Et tall i målene');
    if (m.type === 'hold') return { type: 'hold', merke: merke(), sek: n('sek', .1, 120), ...(m.fall && { fall: 1 }) }; if (m.type === 'fram') return { type: 'fram', merke: merke(), x: n('x', -R, R) }; if (m.type === 'last') return { type: 'last', merke: merke(), N: n('N', 1e-9, 1e13) };
    if (m.type === 'brudd') return { type: 'brudd', x: n('x', -R, R), y: n('y', -R, R), r: n('r', 1e-6 * B, 5 * B) }; if (m.type === 'hel') return { type: 'hel' }; if (m.type === 'ring') return { type: 'ring', merke: merke() }; if (m.type === 'mest') return { type: 'mest', merke: merke() }; if (m.type === 'hoyt') return { type: 'hoyt', sek: n('sek', 1, 20) }; if (m.type === 'mykt') return { type: 'mykt', merke: merke(), g: n('g', 1, 500), sek: n('sek', 1, 60) }; if (m.type === 'tone') return { type: 'tone', merke: merke(), cent: n('cent', 1, 400), ...(m.forhold !== undefined ? { forhold: n('forhold', 1.1, 20) } : { hz: n('hz', 8, 20000) }) }; if (m.type === 'under') return { type: 'under', kg: n('kg', 1e-9, 1e12) }; if (m.type === 'rolig') return { type: 'rolig', merke: merke(), grader: n('grader', .1, 90), sek: n('sek', 1, 120) }; if (m.type === 'flyt') return { type: 'flyt', merke: merke(), sek: n('sek', 1, 60) }; if (m.type === 'svev') return { type: 'svev', merke: merke(), sek: n('sek', 1, 10) }; if (m.type === 'loft') return { type: 'loft', merke: merke(), y: n('y', -R, R) }; if (m.type === 'kurv') return { type: 'kurv', merke: merke(), x0: n('x0', -R, R), x1: n('x1', -R, R), y1: n('y1', -R, R) }; return nei('Et av målene er av et ukjent slag.'); });
  if (!ut.mal.length) nei('Oppdraget mangler et mål.'); ut.stjerner = Array.isArray(o.stjerner) && o.stjerner.length === 2 ? o.stjerner.map(v => tall(v, 0, 1e12, 'Stjernene')) : null; ut.losning = bit(o.losning); if (['energi', 'grader', 'g', 'mm', 'sek', 'baerer', 'hoyde'].includes(o.poeng)) ut.poeng = o.poeng;
  if (o.hoyest) { ut.hoyest = 1; ut.skala = liste(o.skala, 8).filter(Array.isArray).map(q => [tall(q[0], 0, 1e12, 'Lista'), ren(q[1], 40)]); if (o.kilde) ut.kilde = ren(o.kilde, 300); } for (const k of ['strek', 'minst']) if (har(o, k)) ut[k] = tall(o[k], 1e-6 * B, B, 'Streken'); return ut;
}
// Regelsjekken som hører til oppdragene. Gir null når alt er i orden, ellers en norsk setning.
let regler; export const oppdragsmodul = () => (regler ||= import('./missions.js').catch(() => { regler = null; return null; }));
export async function sjekkOppdrag(o, modul) { const m = modul || await oppdragsmodul(); if (!m?.sjekk) return null; try { const f = m.sjekk(o); return f ? ren(String(f), 300) || 'Oppdraget er ugyldig.' : null; } catch { return 'Oppdraget lar seg ikke lese.'; } }

// ---------- pakking ----------
// Lengder blir hele tall i titusendeler av bredden, og hver ring blir en tekststreng med steg fra punkt til punkt.
const ALFA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', NR = new Map([...ALFA].map((c, i) => [c, i]));
const skrivTall = v => { let z = v < 0 ? -2 * v - 1 : 2 * v, s = ''; do { const r = z % 32; z = (z - r) / 32; s += ALFA[r + (z ? 32 : 0)]; } while (z); return s; };
function pakkRing(r, q) { const p = G.cleanRing(r, q); let x = 0, y = 0, s = ''; for (const [a, b] of p.length > 2 ? p : r) { const i = Math.round(a / q), j = Math.round(b / q); if (s && i === x && j === y) continue; s += skrivTall(i - x) + skrivTall(j - y); x = i; y = j; } return s; }
function pakkUtRing(s, q) {
  if (typeof s !== 'string') nei('Koden lar seg ikke lese.'); const v = []; let n = 0, f = 1; for (const c of s) { const k = NR.get(c); if (k === undefined || f > 1e12) nei('Koden lar seg ikke lese.'); n += (k % 32) * f; if (k >= 32) f *= 32; else { v.push(n % 2 ? -(n + 1) / 2 : n / 2); n = 0; f = 1; } }
  const p = []; let x = 0, y = 0; for (let i = 0; i + 1 < v.length; i += 2) p.push([r7((x += v[i]) * q), r7((y += v[i + 1]) * q)]); return p;
}
const r7 = v => +v.toPrecision(7), r5 = v => +v.toPrecision(5), TYPER = ['del', 'fast', 'lodd', 'kule', 'bil', 'presse'], LEDD = ['bolt', 'feste', 'tau'];
// [langt navn, kort navn, slag]: l = lengde, v = vinkel, n = tall, f = flagg, s = som den er, p = punkt
const FELT = [['x', 'x', 'l'], ['y', 'y', 'l'], ['a', 'a', 'v'], ['t', 't', 'n'], ['kg', 'g', 'n'], ['str', 's', 'l5'], ['sprett', 'S', 'n'], ['bredde', 'b', 'l'], ['rate', 'r', 'n'], ['maks', 'M', 'n'], ['fart', 'v', 'n'], ['retning', 'd', 'n2'], ['merke', 'k', 's'], ['navn', 'N', 's'], ['laast', 'l', 'f'], ['lokal', 'o', 'f'], ['uknuselig', 'u', 'f'], ['mu', 'q', 'n0'], ['tann', 'Z', 't'], ['mag', 'G', 'f'], ['loft', 'L', 'f'], ['farge', 'F', 's']];
const LFELT = [['x', 'x', 'l'], ['y', 'y', 'l'], ['a', 'a', 'p'], ['b', 'b', 'p'], ['la', 'A', 'p'], ['lb', 'B', 'p'], ['lengde', 'n', 'l'], ['laast', 'l', 'f'], ['k', 'k', 'n'], ['demp', 'd', 'n0'], ['fart', 'v', 'n'], ['maks', 'M', 'n'], ['lite', 't', 'f']];
const INN = { l: (v, q) => Math.round(v / q), l5: (v, q) => +(v / q).toPrecision(4), v: v => Math.round(v * 1e4), n: v => r5(v), n0: v => r5(v), n2: v => v.map(r5), t: v => [v.z, r7(v.m), r7(v.f)], p: (v, q) => v.map(k => Math.round(k / q)), f: () => 1, s: v => v }, UT = { l: (v, q) => r7(v * q), l5: (v, q) => r7(v * q), v: v => v / 1e4, n: v => v, n0: v => v, n2: v => v, t: v => ({ z: v?.[0], m: v?.[1], f: v?.[2] }), p: (v, q) => v.map(k => r7(k * q)), f: () => 1, s: v => v };
const felter = (F, o, q) => { const r = {}; for (const [lang, kort, slag] of F) if (o[lang] !== undefined) { const v = INN[slag](o[lang], q); if (v !== 0 || slag === 'l' || slag === 'n0') r[kort] = v; } return r; }, felterUt = (F, o, q) => { const r = {}; for (const [lang, kort, slag] of F) if (o[kort] !== undefined) r[lang] = UT[slag](o[kort], q); return r; };

// Numrene på tingene blir 1, 2, 3 …, og en bil tar tre (den har to hjul). Det du bygger i et oppdrag, teller videre etter scenen, så ledd mellom dem holder.
const plasser = L => L.reduce((n, t) => n + ((t?.type || TYPER[t?.T || 0]) === 'bil' ? 3 : 1), 0), nummerer = (T, n = 1, nr = new Map()) => { const ut = new Map(nr); for (const t of T) { const k = plasser([t]); if (t.id) for (let i = 0; i < k; i++) ut.set(t.id + i, n + i); n += k; } return ut; };
function pakkBit(b, q, mat, nr = nummerer(b.ting)) {
  const T = b.ting.map(t => { const r = felter(FELT, t, q), i = TYPER.indexOf(t.type); if (i) r.T = i; if (t.mat && t.mat !== mat) r.m = t.mat; if (t.flate) r.f = t.flate.map(f => pakkRing(f, q)).join(' '); return r; });
  const L = b.ledd.map(l => { const r = felter(LFELT, l, q); r.T = LEDD.indexOf(l.type); if (l.ai !== undefined) { r.i = nr.get(l.ai) || 0; r.j = nr.get(l.bi) || 0; } return r; }); return L.length ? { t: T, l: L } : { t: T };
}
const harNummer = b => Array.isArray(b?.P) || (Array.isArray(b?.l) && b.l.some(l => l && l.i !== undefined));
function pakkUtBit(b, q, mat, nummer = harNummer(b), n = 1) {
  if (!obj(b) || !Array.isArray(b.t) || b.t.length > GRENSER.ting) nei('Koden lar seg ikke lese.'); const L = Array.isArray(b.l) ? b.l : [];
  const ting = b.t.map(o => { if (!obj(o)) nei('Koden lar seg ikke lese.'); const t = { type: TYPER[o.T || 0], ...felterUt(FELT, o, q) }; if (nummer) t.id = n; n += t.type === 'bil' ? 3 : 1; if (o.f !== undefined) t.flate = String(o.f).split(' ').map(s => pakkUtRing(s, q)); if (t.lokal) { t.x ??= 0; t.y ??= 0; } if (t.type === 'del') t.mat = o.m ?? mat; return t; });
  const ledd = L.map(o => { if (!obj(o)) nei('Koden lar seg ikke lese.'); const l = { type: LEDD[o.T], ...felterUt(LFELT, o, q) }; if (o.i !== undefined) { l.ai = o.i; l.bi = o.j || 0; } return l; }); return { ting, ledd };
}
const pakkScene = s => ({ b: s.bredde, g: r5(s.g), h: r5(s.t), m: s.mat, ...(s.bolt && s.bolt !== 1 && { B: r5(s.bolt) }), ...(s.fri && { F: 1 }), ...(s.utenpaa && { U: 1 }), ...(s.uvekt && { E: 1 }), ...(s.vind && { V: [s.vind.stoff === 'vann' ? 1 : 0, r5(s.vind.fart)] }), ...(s.hav && { H: [r5(s.hav.y), r5(s.hav.hoyde || 0), r5(s.hav.lengde || 0)] }), ...(s.penner?.length && { P: s.penner.map(p => [nummerer(s.ting).get(p.ti) || 0, ...p.l.map(v => Math.round(v / s.bredde * 1e4))]) }), ...(s.skjelv && { q: [s.skjelv.a, s.skjelv.f, s.skjelv.sek, s.skjelv.om || 0].map(r5) }), ...pakkBit(s, s.bredde / 1e4, s.mat) }), pakkUtScene = (p, nummer) => { if (!obj(p) || !(p.b > 0)) nei('Koden lar seg ikke lese.'); return { bredde: p.b, g: p.g, t: p.h, mat: p.m, ...(p.B && { bolt: p.B }), ...(p.F && { fri: 1 }), ...(p.U && { utenpaa: 1 }), ...(p.E && { uvekt: 1 }), ...(Array.isArray(p.H) && { hav: { y: p.H[0], ...(p.H[1] && { hoyde: p.H[1] }), ...(p.H[2] && { lengde: p.H[2] }) } }), ...(Array.isArray(p.V) && { vind: { stoff: p.V[0] ? 'vann' : 'luft', fart: p.V[1] } }), ...(Array.isArray(p.P) && { penner: p.P.map(q => ({ ti: q?.[0], l: [q?.[1] * p.b / 1e4, q?.[2] * p.b / 1e4] })) }), ...(Array.isArray(p.q) && { skjelv: { a: p.q[0], f: p.q[1], sek: p.q[2], om: p.q[3] } }), ...pakkUtBit(p, p.b / 1e4, p.m, nummer) }; };
function pakkOppdrag(o) { const q = o.scene.bredde / 1e4, m = o.scene.mat, S = nummerer(o.scene.ting), egen = b => b && pakkBit(b, q, m, nummerer(b.ting, plasser(o.scene.ting) + 1, S)), L = v => Math.round(v / q), r = { i: o.id, n: o.navn, c: o.kapittel, x: o.tekst, h: o.hint, e: o.laer, s: pakkScene(o.scene), m: o.mat, k: o.maksKg, v: o.verktoy.map(v => VERKTOY.indexOf(v)), z: o.sone?.map(L), a: egen(o.start), g: o.mal.map(g => { const k = { ...g }; for (const f of ['x', 'y', 'r']) if (k[f] !== undefined) k[f] = L(k[f]); return k; }), j: o.stjerner, o: egen(o.losning), p: o.poeng, H: o.hoyest, S: o.skala, K: o.kilde, b: o.strek, w: o.minst }; for (const k in r) if (r[k] === null || r[k] === undefined || r[k] === '') delete r[k]; return r; }
function pakkUtOppdrag(p) { if (!obj(p)) nei('Koden lar seg ikke lese.'); const nr = [p.s, p.a, p.o].some(harNummer), scene = pakkUtScene(p.s, nr), egen = b => (b ? pakkUtBit(b, q, m, nr, plasser(scene.ting) + 1) : null), q = scene.bredde / 1e4, m = scene.mat, L = v => r7(v * q); return { id: p.i, navn: p.n, kapittel: p.c, tekst: p.x, hint: p.h, laer: p.e, scene, mat: p.m, maksKg: p.k, verktoy: Array.isArray(p.v) ? p.v.map(i => VERKTOY[i]) : [], sone: Array.isArray(p.z) ? p.z.map(L) : null, start: egen(p.a), mal: Array.isArray(p.g) ? p.g.map(g => { if (!obj(g)) nei('Koden lar seg ikke lese.'); const k = { ...g }; for (const f of ['x', 'y', 'r']) if (k[f] !== undefined) k[f] = L(k[f]); return k; }) : [], stjerner: p.j, losning: egen(p.o), poeng: p.p, hoyest: p.H, skala: p.S, kilde: p.K, strek: p.b, minst: p.w }; }

// En utfordring fra en duell: hvilket brett, hvem som sendte den, og hva den holdt
const vaskDuell = d => ({ id: /^[a-z]{2,12}$/.test(d?.id) ? d.id : nei('Brettet finnes ikke.'), fro: Number.isInteger(d.fro) && d.fro >= 0 && d.fro < 2 ** 40 ? d.fro : nei('Brettet er ødelagt.'), navn: ren(d.navn, 14) || 'Vennen', verdi: r5(tall(d.verdi, 0, 1e12, 'Resultatet')) });

// En berg-og-dal-bane: bare knutene, i meter
export function vaskBane(d) { if (!obj(d) || !Array.isArray(d.P) || d.P.length < 7 || d.P.length > 120) nei('Her er det ingen bane.'); return { P: d.P.map(p => { if (!Array.isArray(p) || p.length !== 2) nei('Koden lar seg ikke lese.'); return [tall(p[0], -50, 50, 'Et punkt på banen'), tall(p[1], 0, 60, 'Et punkt på banen')]; }) }; }
// En stafett: en rekke bord med samme mål. Hvert bord er det spilleren bygde, og slik kula kom inn og gikk ut
const NAR = (v, lo, hi) => tall(v, lo, hi, 'Farten til kula'), vaskKule = u => ({ y: r5(NAR(u?.y, 0, 2)), vx: r5(NAR(u?.vx, -20, 20)), vy: r5(NAR(u?.vy, -20, 20)), w: r5(NAR(u?.w ?? 0, -1e3, 1e3)), ...(u?.sek !== undefined && { sek: r5(NAR(u.sek, 0, 60)) }) });
export function vaskStafett(d) {
  if (!obj(d) || !Array.isArray(d.deler) || !d.deler.length || d.deler.length > 60) nei('Her er det ingen stafett.'); const tell = { n: 0 };
  return { id: heltall(d.id) || (Number.isInteger(d.id) && Math.abs(d.id) < 2 ** 32 ? d.id : 1), deler: d.deler.map(q => ({ navn: ren(q?.navn, 14) || 'Ukjent', ...(typeof q?.knep === 'string' && /^[a-z]{2,12}$/.test(q.knep) && { knep: q.knep }), inn: vaskKule(q?.inn), ut: vaskKule(q?.ut), ...vaskBit(obj(q) ? q : {}, 1, tell) })) };
}
const Q = 1e-4, KULE = u => [u.y, u.vx, u.vy, u.w, u.sek ?? 0], TILKULE = a => (Array.isArray(a) ? { y: a[0], vx: a[1], vy: a[2], w: a[3], sek: a[4] } : null);
const pakkStafett = d => ({ i: d.id, d: d.deler.map(q => ({ n: q.navn, ...(q.knep && { k: q.knep }), a: KULE(q.inn), b: KULE(q.ut), ...pakkBit(q, Q, 'akryl', nummerer(q.ting, STAFETTPLASS)) })) }), STAFETTPLASS = 10;
const pakkUtStafett = p => ({ id: p.i, deler: Array.isArray(p.d) ? p.d.slice(0, 61).map(q => { if (!obj(q)) nei('Koden lar seg ikke lese.'); return { navn: q.n, knep: q.k, inn: TILKULE(q.a), ut: TILKULE(q.b), ...pakkUtBit(q, Q, 'akryl', true, STAFETTPLASS) }; }) : null });

// ---------- kode ----------
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = u => { let c = 0xffffffff; for (const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const til64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fra64 = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
// Sender bytene gjennom en strøm, en liten bit om gangen, og stopper så snart det som kommer ut, blir for stort.
async function strom(u, S, format, tak) {
  let i = 0; const inn = new ReadableStream({ pull(c) { if (i >= u.length) return c.close(); c.enqueue(u.slice(i, i += 512)); } }, { highWaterMark: 0 }), les = inn.pipeThrough(new S(format)).getReader(), biter = []; let n = 0;
  for (;;) { const { done, value } = await les.read(); if (done) break; n += value.length; if (n > tak) { les.cancel().catch(() => {}); throw new KodeFeil('Innholdet i koden er for stort.', 'stor'); } biter.push(value); }
  const ut = new Uint8Array(n); let o = 0; for (const b of biter) { ut.set(b, o); o += b.length; } return ut;
}

// x: en scene (w.save()), en World, { navn, scene } eller et oppdrag.
function vaskLaat(m, d) { return m.vask(d) || nei('Her er det ingen låt.'); }
export async function tilKode(x) {
  if (typeof CompressionStream === 'undefined') throw new KodeFeil('Nettleseren er for gammel til å lage koder. Oppdater den og prøv igjen.', 'gammel');
  const d = typeof x?.save === 'function' ? x.save() : x, p = d?.laat ? { l: (await import('./laat.js')).kort(vaskLaat(await import('./laat.js'), d.laat)) } : d?.bane ? { b: vaskBane(d.bane).P.flat().map(v => Math.round(v * 100)) } : d?.stafett ? { r: pakkStafett(vaskStafett(d.stafett)) } : d?.duell ? { s: pakkScene(vaskScene(d.scene)), d: Object.values(vaskDuell(d.duell)) } : Array.isArray(d?.mal) ? { o: pakkOppdrag(vaskOppdrag(d)) } : d?.scene ? { s: pakkScene(vaskScene(d.scene)), n: ren(d.navn, 60) || undefined } : { s: pakkScene(vaskScene(d)) };
  const z = await strom(new TextEncoder().encode(JSON.stringify(p)), CompressionStream, 'deflate-raw', Infinity), u = new Uint8Array(z.length + 4); new DataView(u.buffer).setUint32(0, crc(z)); u.set(z, 4);
  const kode = PREFIKS + til64(u); if (kode.length > GRENSER.kode) throw new KodeFeil('Dette er for stort til å bli en kode.', 'stor'); return kode;
}

// Gir tilbake det samme slaget som ble sendt inn. Kaster bare KodeFeil, med en norsk setning i message.
export async function fraKode(tekst, { modul } = {}) {
  try {
    if (typeof tekst !== 'string' || !tekst.trim()) throw new KodeFeil('Lim inn en kode som begynner med BEB1.', 'tom'); if (tekst.length > GRENSER.kode * 1.5) throw new KodeFeil('Teksten er for lang til å være en kode.', 'stor'); const m = /BEB(\d+)\s*\./.exec(tekst);
    if (!m) throw new KodeFeil('Dette er ikke en kode herfra. Den skal begynne med BEB1.', 'ukjent'); if (m[1] !== '1') throw new KodeFeil('Koden er laget med en nyere utgave. Last siden på nytt og prøv igjen.', 'nyere'); if (typeof DecompressionStream === 'undefined') throw new KodeFeil('Nettleseren er for gammel til å lese koder. Oppdater den og prøv igjen.', 'gammel');
    const rest = tekst.slice(m.index + m[0].length).replace(/[\u200b\u2060\ufeff\u00ad]/g, ''); let z = null; // først fram til første mellomrom, så med linjeskift tatt bort (e-post deler lange linjer)
    for (const s of [/^\s*([\w-]*)/.exec(rest)[1], /^[\w-]*/.exec(rest.replace(/\s+/g, ''))[0]]) { if (s.length % 4 === 1) continue; const u = fra64(s); if (u.length > 4 && new DataView(u.buffer).getUint32(0) === crc(u.subarray(4))) { z = u.subarray(4); break; } }
    if (!z) throw new KodeFeil('Koden er ikke hel. Kopier alt sammen, fra BEB1 til siste tegn, og prøv igjen.', 'skadet');
    const p = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await strom(z, DecompressionStream, 'deflate-raw', GRENSER.utpakket)));
    if (p?.l && typeof p.l === 'object') return { laat: vaskLaat(await import('./laat.js'), p.l) }; if (Array.isArray(p?.b)) return { bane: vaskBane({ P: p.b.length % 2 || p.b.length > 300 ? null : p.b.reduce((a, v, i) => (i % 2 ? a.at(-1).push(v / 100) : a.push([v / 100]), a), []) }) }; if (obj(p?.r)) return { stafett: vaskStafett(pakkUtStafett(p.r)) }; if (obj(p?.o)) { const o = vaskOppdrag(pakkUtOppdrag(p.o)), f = await sjekkOppdrag(o, modul); if (f) throw new KodeFeil(f); return o; }
    const s = vaskScene(pakkUtScene(p?.s)); if (Array.isArray(p.d)) return { duell: vaskDuell({ id: p.d[0], fro: p.d[1], navn: p.d[2], verdi: p.d[3] }), scene: s }; return p.n ? { navn: ren(p.n, 60), scene: s } : s;
  } catch (e) { throw e instanceof KodeFeil ? e : new KodeFeil('Koden lar seg ikke lese.', 'skadet'); }
}
