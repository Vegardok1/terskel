// Gjør en tegnet del om til filer man kan lage den av: STL (3D-printer), SVG (laserkutter), DXF (CAD) og PNG (bilde).
// Alle filene er i millimeter, og delen flyttes så nedre venstre hjørne ligger i 0, 0. Ren regning uten nettleser, bortsett fra png().
import earcut from '../lib/earcut.js';
import { ringArea, area, bounds, segDist, union } from './geom.js';

const MIKRON = 1e-3; // minste steg i filene, i mm

// Flaten i mm med hjørnet i origo: avrundet, uten doble punkter, ytterringen mot klokka og hullene med klokka.
function iMm(flate, skala, steg = MIKRON) {
  const ut = [];
  if (Array.isArray(flate) && flate[0]?.length > 2 && skala > 0) {
    const [x0, y0] = bounds(flate), rund = v => Math.fround(Math.round(v * skala / steg) * steg);
    for (let k = 0; k < flate.length; k++) {
      const r = []; for (const p of flate[k]) { const q = [rund(p[0] - x0), rund(p[1] - y0)], s = r[r.length - 1]; if (!s || s[0] !== q[0] || s[1] !== q[1]) r.push(q); }
      while (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop();
      const a = r.length > 2 ? ringArea(r) : 0;
      if (!(Math.abs(a) > steg * steg * 4)) { if (!k) break; continue; }
      ut.push(a > 0 === !k ? r : r.reverse());
    }
  }
  if (!ut.length) throw new Error('Formen er for liten til å lage en fil av.');
  return ut;
}

// Der randen så vidt berører seg selv i ett punkt, ville fire vegger delt samme kant. Da skilles punktene med et par mikron.
function skill(ringer, steg) {
  const n = ringer.reduce((s, r) => s + r.length, 0); if (n > 6000) return ringer;
  const alle = ringer.flat();
  let ut = ringer.map(r => { // et punkt som ligger midt på en annen kant, blir et punkt på den kanten også
    const ny = []; r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], x0 = Math.min(a[0], b[0]) - steg, x1 = Math.max(a[0], b[0]) + steg, y0 = Math.min(a[1], b[1]) - steg, y1 = Math.max(a[1], b[1]) + steg, dx = b[0] - a[0], dy = b[1] - a[1], paa = [];
      for (const p of alle) if (p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1 && !lik(p, a) && !lik(p, b) && segDist(p[0], p[1], a[0], a[1], b[0], b[1]) < steg * .6) paa.push([(p[0] - a[0]) * dx + (p[1] - a[1]) * dy, p]);
      ny.push([a[0], a[1]]); paa.sort((u, v) => u[0] - v[0]); for (const [, p] of paa) if (!lik(p, ny[ny.length - 1])) ny.push([p[0], p[1]]);
    }); return ny;
  });
  const steder = new Map();
  ut.forEach((r, k) => r.forEach((p, i) => { const id = p[0] + ' ' + p[1], l = steder.get(id); if (l) l.push([k, i]); else steder.set(id, [[k, i]]); }));
  for (const l of steder.values()) while (l.length > 1) {
    const vink = l.map(([k, i]) => { const r = ut[k], p = r[i], a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length]; return [Math.atan2(a[1] - p[1], a[0] - p[0]), Math.atan2(b[1] - p[1], b[0] - p[0])]; });
    // Materialet ligger til venstre, altså mot klokka fra b til a. Flytt punktet inn i den siden der ingen av de andre er.
    let hvem = 0, retning = 0; for (let j = 0; j < l.length; j++) {
      const [a, b] = vink[j], v = mod(a - b), andre = vink.flatMap((q, m) => (m === j ? [] : q)).map(q => mod(q - b));
      if (andre.every(q => q >= v - 1e-9)) { hvem = j; retning = b + v / 2; break; }
      if (andre.every(q => q <= v + 1e-9)) { hvem = j; retning = b + v + (2 * Math.PI - v) / 2; break; }
    }
    const [k, i] = l.splice(hvem, 1)[0], p = ut[k][i]; ut[k][i] = [Math.fround(p[0] + 3 * steg * Math.cos(retning)), Math.fround(p[1] + 3 * steg * Math.sin(retning))];
  }
  return ut;
}
const lik = (p, q) => p[0] === q[0] && p[1] === q[1];
const mod = v => { v %= 2 * Math.PI; return v < 0 ? v + 2 * Math.PI : v; };

// Trekanter som bruker hvert eneste punkt på randen. earcut hopper over punkter på rette linjer, og da ville det blitt glipper mot sideveggene.
function trekanter(ringer) {
  const p = ringer.flat(), n = p.length, hull = [], rand = new Set(); let o = 0;
  ringer.forEach((r, k) => { if (k) hull.push(o); r.forEach((_, i) => rand.add((o + i) * n + o + (i + 1) % r.length)); o += r.length; });
  const ut = earcut(p.flat(), hull), tri = [], vei = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[c][0] - p[a][0]) * (p[b][1] - p[a][1]);
  for (let i = 0; i < ut.length; i += 3) { const v = vei(ut[i], ut[i + 1], ut[i + 2]); if (v) tri.push(v > 0 ? [ut[i], ut[i + 1], ut[i + 2]] : [ut[i], ut[i + 2], ut[i + 1]]); }
  let tett = false;
  for (let runde = 0; runde < 40; runde++) {
    const kant = new Map(); let dobbel = 0;
    tri.forEach((t, j) => { for (let e = 0; e < 3; e++) { const id = t[e] * n + t[(e + 1) % 3]; if (kant.has(id)) dobbel++; kant.set(id, [j, e]); } });
    const aapne = [], punkt = new Set();
    for (const [id, sted] of kant) { const a = Math.floor(id / n), b = id % n; if (!rand.has(id) && !kant.has(b * n + a)) { aapne.push([a, b, sted]); punkt.add(a).add(b); } }
    for (const id of rand) if (!kant.has(id)) { punkt.add(Math.floor(id / n)).add(id % n); dobbel++; }
    if (!aapne.length) { tett = !dobbel; break; }
    const brukt = new Set(); let delt = 0;
    for (const [a, b, [j, e]] of aapne) {
      if (brukt.has(j)) continue; const A = p[a], B = p[b], dx = B[0] - A[0], dy = B[1] - A[1], l = dx * dx + dy * dy, paa = [];
      for (const q of punkt) { if (q === a || q === b) continue; const t = ((p[q][0] - A[0]) * dx + (p[q][1] - A[1]) * dy) / l; if (t > 0 && t < 1 && Math.abs((p[q][0] - A[0]) * dy - (p[q][1] - A[1]) * dx) < 1e-5 * Math.sqrt(l)) paa.push([t, q]); }
      if (!paa.length) continue; paa.sort((u, v) => u[0] - v[0]); const c = tri[j][(e + 2) % 3], rekke = [a, ...paa.map(q => q[1]), b]; brukt.add(j); delt++;
      tri[j] = [rekke[0], rekke[1], c]; for (let i = 1; i < rekke.length - 1; i++) tri.push([rekke[i], rekke[i + 1], c]);
    }
    if (!delt) break;
  }
  const A = tri.reduce((s, t) => s + vei(...t) / 2, 0), F = area(ringer);
  return { p, tri, tett: tett && Math.abs(A - F) <= F * 1e-5 + 1e-6 };
}

// Binær STL, liggende flatt på platen (z fra 0 til tykkelsen). Vanntett: hver kant deles av nøyaktig to trekanter.
export function stl(flate, tykkelse, { skala = 1000 } = {}) {
  const T = Math.fround(tykkelse * skala); if (!(T > 0)) throw new Error('Delen mangler tykkelse.');
  const b = flate?.[0]?.length ? bounds(flate) : [0, 0, 0, 0], steg = Math.max(MIKRON, Math.max(b[2] - b[0], b[3] - b[1]) * skala / 2 ** 22), mm = iMm(flate, skala, steg);
  const lag = flater => { const alle = skill(flater.flat(), steg); let i = 0; return flater.map(f => { const ringer = alle.slice(i, i += f.length); return { ringer, ...trekanter(ringer) }; }); };
  let deler = lag([mm]);
  if (!deler[0].tett) for (const tol of [2, 10, 50]) { // randen krysser seg selv: rydd formen med noen mikron slingring og prøv igjen
    const ny = lag(union(mm, [], tol * steg)); if (ny.length && ny.every(d => d.tett)) { deler = ny; break; }
  }
  const antall = deler.reduce((s, d) => s + d.tri.length * 2 + d.p.length * 2, 0), ut = new Uint8Array(84 + antall * 50), v = new DataView(ut.buffer); let o = 84;
  const tittel = 'Baere eller briste, millimeter'; for (let i = 0; i < tittel.length; i++) ut[i] = tittel.charCodeAt(i); v.setUint32(80, antall, true);
  const skriv = (nx, ny, nz, ...h) => { for (const q of [nx, ny, nz, ...h.flat()]) { v.setFloat32(o, q, true); o += 4; } o += 2; };
  for (const { ringer, p, tri } of deler) {
    for (const [a, b, c] of tri) { skriv(0, 0, 1, [...p[a], T], [...p[b], T], [...p[c], T]); skriv(0, 0, -1, [...p[c], 0], [...p[b], 0], [...p[a], 0]); }
    for (const r of ringer) r.forEach((a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); skriv(dy / l, -dx / l, 0, [...a, 0], [...b, 0], [...b, T]); skriv(dy / l, -dx / l, 0, [...a, 0], [...b, T], [...a, T]); });
  }
  return ut;
}

const tall = v => String(+v.toFixed(3)), trygg = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Én lukket strek per ring, 0,1 mm rød (vanlig farge for kutt). Hullene kommer først, så delen ikke løsner før de er skåret.
export function svg(flate, { skala = 1000, navn = 'Del' } = {}) {
  const f = iMm(flate, skala), [, , b, h] = bounds(f), m = 2, W = tall(b + 2 * m), H = tall(h + 2 * m);
  const vei = r => `    <path d="M${r.map(p => `${tall(p[0] + m)} ${tall(h - p[1] + m)}`).join('L')}Z"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n  <title>${trygg(navn)}</title>\n  <g id="kutt" fill="none" stroke="#ff0000" stroke-width="0.1" stroke-linejoin="round">\n${[...f.slice(1), f[0]].map(vei).join('\n')}\n  </g>\n</svg>\n`;
}

// DXF R12 (AC1009): lukkede POLYLINE på laget KUTT. R12 har ikke noe felt for enhet, så millimeter står som kommentar.
export function dxf(flate, { skala = 1000 } = {}) {
  const f = iMm(flate, skala), [, , b, h] = bounds(f), l = [], k = (...a) => { for (let i = 0; i < a.length; i += 2) l.push(String(a[i]).padStart(3), String(a[i + 1])); };
  k(999, 'Baere eller briste, enhet: millimeter', 0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$EXTMIN', 10, 0, 20, 0, 30, 0, 9, '$EXTMAX', 10, tall(b), 20, tall(h), 30, 0, 0, 'ENDSEC');
  k(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0, 0, 'ENDTAB');
  k(0, 'TABLE', 2, 'LAYER', 70, 2, 0, 'LAYER', 2, 0, 70, 0, 62, 7, 6, 'CONTINUOUS', 0, 'LAYER', 2, 'KUTT', 70, 0, 62, 1, 6, 'CONTINUOUS', 0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  for (const r of [...f.slice(1), f[0]]) { k(0, 'POLYLINE', 8, 'KUTT', 66, 1, 10, 0, 20, 0, 30, 0, 70, 1); for (const p of r) k(0, 'VERTEX', 8, 'KUTT', 10, tall(p[0]), 20, tall(p[1]), 30, 0); k(0, 'SEQEND', 8, 'KUTT'); }
  k(0, 'ENDSEC', 0, 'EOF'); return l.join('\r\n') + '\r\n';
}

// Bildet på lerretet. For WebGL må det tegnes rett før kallet (samme bilde), ellers kan lerretet være tomt.
export const png = c => (c.convertToBlob ? c.convertToBlob({ type: 'image/png' }) : new Promise((ja, nei) => c.toBlob(b => (b ? ja(b) : nei(new Error('Klarte ikke å lage bildet.'))), 'image/png')));

// Mål i SI: meter, m², m³, kg.
export function maal(flate, tykkelse, rho) { const b = bounds(flate), A = area(flate), V = A * tykkelse; return { bredde: b[2] - b[0], hoyde: b[3] - b[1], areal: A, volum: V, masse: V * rho }; }

export function filnavn(tekst) {
  const s = String(tekst ?? '').normalize('NFC').toLowerCase().replace(/æ|ä/g, 'ae').replace(/ø|ö/g, 'oe').replace(/å/g, 'aa').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '');
  return !s ? 'uten-navn' : /^(con|prn|aux|nul|com\d|lpt\d)$/.test(s) ? s + '-del' : s;
}
