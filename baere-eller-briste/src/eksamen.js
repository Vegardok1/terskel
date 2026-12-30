// Eksamen: noen oppgaver på tid, uten hint og uten å få vite om det stemmer, og så sensur etterpå. Reglene ligger her, skjermen i eksamenvis.js.
// Oppgavene lages av frøet, så samme kode gir samme eksamen. Alt som skal huskes, er { id, fro, svar, i, brukt }.
import * as O from './ove.js';
import * as E from './egenbjelke.js';
import { terning } from './ovetall.js';

export const LENGDER = [
  { id: 'kort', navn: 'Kvarteret', min: 15, deler: ['bjelke', 'snitt'], hva: 'En bjelke og et tverrsnitt' },
  { id: 'halv', navn: 'Halvtimen', min: 30, deler: ['bjelke', 'fagverk', 'snitt'], hva: 'En bjelke, et fagverk og et tverrsnitt' },
  { id: 'hel', navn: 'Timen', min: 60, deler: ['bjelke', 'vegg', 'fagverk', 'snitt', 'profil'], hva: 'Tre bjelker, et fagverk og et tverrsnitt' }];
export const lengde = id => LENGDER.find(l => l.id === id);
const TYPER = { bjelke: ['to', 'jevnogen', 'del', 'utstikk', 'trekant', 'vri', 'skra'], vegg: ['fast', 'fastjevn'], profil: ['to', 'jevnogen', 'utstikk', 'enkel'] }, SLAG = { bjelke: 'Bjelke', vegg: 'Bjelke i vegg', fagverk: 'Fagverk', snitt: 'Tverrsnitt', profil: 'Velg profil' }, mal = id => O.MALER.find(m => m.id === id);
export const nyttFro = (r = Math.random()) => 1000 + Math.floor(r * 9000); // fire siffer, så koden er lett å si til en venn
export const ny = (id, fro = nyttFro()) => ({ id, fro, i: 0, brukt: 0, svar: lag(id, fro).map(d => d.sp.Q.map(() => '')) });
// Oppgavene: { slag, navn, o, utg, sp, tekst }
export function lag(id, fro) {
  const L = lengde(id), R = terning(fro * 7 + L.min); let brukt = null; return L.deler.map((slag, i) => {
    const f = fro * 13 + i * 101 + L.min, M = slag === 'fagverk' ? R.velg(O.MALER.filter(m => O.erFagverk(m.o))) : slag === 'snitt' ? R.velg(O.MALER.filter(m => O.erSnitt(m.o) && m.id !== 's-boks')) : mal(R.velg(TYPER[slag].filter(t => t !== brukt))); if (slag === 'bjelke') brukt = M.id;
    // «Velg profil» finnes ikke for alle tall, så let til det går
    let o, utg; for (let k = 0; k < 30; k++) { [o, utg] = O.utgave(O.nyeTall(M.o, f + k * 17), slag === 'profil' ? 2 : slag === 'bjelke' ? 1 : slag === 'snitt' ? R.velg([0, 1, 2]) : 0); if (slag !== 'profil' || utg === 'profil') break; }
    return { slag, navn: SLAG[slag], mal: M.id, type: M.navn, o, utg, sp: O.sporsmal(o, { utg }), tekst: O.tekst(o, { utg }) }; });
}
// Hvert spørsmål teller like mye. Er svaret galt bare fordi noe lenger oppe var galt, trekker det ikke. Riktige siffer med feil fortegn eller feil enhet gir halvt
export function rett(sp, i, svar) {
  const q = sp.Q[i], L = svar.map((s, j) => O.les(s, sp.Q[j].enhet)), alle = {}; L.forEach((l, j) => { if (l.v !== null) alle[sp.Q[j].id] = l.v; }); if (L[i].tom) return { p: 0, slag: 'tom', tips: '' }; if (L[i].v === null) return { p: 0, slag: 'feil', tips: L[i].feil, v: null };
  const v = L[i].v, d = O.vurder(sp, q, v, alle); if (d.rett) return { p: 1, slag: 'rett', tips: '', v }; if (O.folgefeil(d)) return { p: 1, slag: 'folge', tips: d.tips, v }; const an = sp.Q.findIndex((p, j) => j < i && ['A', 'B'].includes(p.id) && ['A', 'B'].includes(q.id)); if (an >= 0 && L[an].v !== null && Math.abs(L[an].v / (sp.Q[an].svar || 1e-9) - 1) > .015 && Math.abs((L[an].v + v) / (sp.Q[an].svar + q.svar) - 1) < .008) return { p: 1, slag: 'folge', tips: `Riktig regnet videre fra ${sp.Q[an].tekst.replace(/^(?:Den loddrette s|S)tøttekraften i /, '')}: summen stemmer.`, v }; const k = q.svar ? v / q.svar : 0, ti = Math.abs(k) > 0 ? Math.log10(Math.abs(k)) : .5, siffer = Math.abs(ti - Math.round(ti)) < .0065 && Math.abs(ti) < 9.5; if (!d.kjent && q.id !== 'p' && Math.abs(k - 1) <= .035) return { p: .5, slag: 'halv', tips: 'Nesten. Det er rundet av for grovt. Ta med minst tre siffer, også underveis.', v }; return { p: siffer && q.id !== 'x' && q.id !== 'p' ? .5 : 0, slag: siffer && q.id !== 'x' && q.id !== 'p' ? 'halv' : 'feil', tips: d.kjent || siffer ? d.tips : '', v };
}
// Grensene er de NTNU bruker når eksamener rettes i prosent
export const GRENSER = [['A', 89], ['B', 77], ['C', 65], ['D', 53], ['E', 41], ['F', 0]], ORD = { A: 'Fremragende', B: 'Meget god', C: 'God', D: 'Nokså god', E: 'Tilstrekkelig', F: 'Ikke bestått ennå' };
export const karakter = p => GRENSER.find(([, g]) => Math.round(p) >= g)[0];
export function sensur(e) {
  const D = lag(e.id, e.fro), deler = D.map((d, i) => { const svar = d.sp.Q.map((_, j) => String(e.svar?.[i]?.[j] ?? '')), S = svar.map((_, j) => rett(d.sp, j, svar)); return { ...d, svar, S, p: S.reduce((a, s) => a + s.p, 0), av: S.length }; }), p = deler.reduce((a, d) => a + d.p, 0), av = deler.reduce((a, d) => a + d.av, 0), prosent = 100 * p / av, k = karakter(prosent), G = GRENSER.findIndex(g => g[0] === k), over = G ? GRENSER[G - 1] : null;
  return { deler, p, av, prosent, k, neste: over && { k: over[0], p: Math.max(.5, Math.ceil(2 * ((over[1] - .5) * av / 100 - p)) / 2) } };
}
// Svarene slik oppgavene vil ha dem, også når noe er lagret av en eldre utgave
export const svarene = (e, D) => D.map((d, i) => d.sp.Q.map((_, j) => { const s = e.svar?.[i]?.[j]; return typeof s === 'string' ? s.slice(0, 60) : ''; }));
// Et stykke av momentdiagrammet for hvert spørsmål, så hele oppgaven blir én bue til sammen: [[13 tall], …]
export function stykker(o, n) { const N = 12 * n, M = O.momentform(o, N); return Array.from({ length: n }, (_, i) => M.slice(12 * i, 12 * i + 13)); }
export const gyldig = e => { try { return !!e && !!lengde(e.id) && Number.isInteger(e.fro) && e.fro > 0 && e.fro < 1e6 && Array.isArray(e.svar) && Number.isFinite(e.brukt); } catch { return false; } };
export const klokka = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// Formelarket: det du får ha med
export const ARK = [
  ['Støttekrefter', ['ΣF = 0 og ΣM = 0', 'Kraft F i avstanden a fra A, lengde L:  B = F · a / L,  A = F · (L − a) / L']],
  ['Største moment', ['Kraft F midt på:  M = F · L / 4', 'Kraft F i avstanden a fra A og b fra B:  M = F · a · b / L', 'Jevn last q på hele:  M = q · L² / 8', 'Fast i veggen, kraft ytterst:  M = F · L', 'Fast i veggen, jevn last:  M = q · L² / 2']],
  ['Fordelte laster', ['Jevn last:  Q = q · lengden, midt i lasten', 'Trekantlast:  Q = ½ · q · lengden, ⅓ fra den høye enden']],
  ['Spenning', ['σ = M / W = M · c / I', '1 MPa = 1 N/mm²,  1 kNm = 10⁶ Nmm']],
  ['Tverrsnitt', ['y₀ = Σ(A · y) / ΣA, der y er midten av hver del', 'Rektangel:  I = b · h³ / 12,  W = b · h² / 6', 'Steiner:  I = Σ(I₀ + A · a²)', 'W = I / c, der c er den lengste avstanden ut til kanten']],
  ['Fagverk', ['I hver knute:  ΣFx = 0 og ΣFy = 0', 'Loddrett del = S · sin v,  vannrett del = S · cos v', 'Strekk er pluss']]];
