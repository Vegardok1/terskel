// Sjekker filene som lages til 3D-printer, laserkutter og CAD. Kjør: node test/eksport.mjs
// Med «pip install ezdxf trimesh» kontrolleres de også av to uavhengige programmer.
import { spawnSync } from 'node:child_process'; import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import * as g from '../src/geom.js'; import { stl, svg, dxf, maal, filnavn, png } from '../src/export.js';
let feil = 0, antall = 0; const ok = (navn, bra, tekst = '') => { antall++; if (!bra) feil++; if (!bra || !navn.startsWith('·')) console.log(`${bra ? 'ok ' : 'FEIL'} ${navn}${tekst ? ': ' + tekst : ''}`); };
const naer = (a, b, tol) => Math.abs(a - b) <= tol * Math.abs(b);

// Leser STL-en på nytt fra bytene og teller alt
function les(u) {
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength), n = v.getUint32(80, true), t = []; if (u.length !== 84 + 50 * n) throw new Error('feil lengde');
  for (let i = 0, o = 84; i < n; i++, o += 50) { const q = []; for (let k = 0; k < 12; k++) q.push(v.getFloat32(o + 4 * k, true)); t.push({ n: q.slice(0, 3), p: [q.slice(3, 6), q.slice(6, 9), q.slice(9, 12)] }); }
  const kant = new Map(); let V = 0, vendt = 0, flat = 0, Z = 0;
  for (const { n: m, p } of t) {
    const [a, b, c] = p, e = b.map((x, i) => x - a[i]), f = c.map((x, i) => x - a[i]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...x);
    if (!(l > 0)) flat++; else if ((x[0] * m[0] + x[1] * m[1] + x[2] * m[2]) / l < .999 && l > 1e-3) vendt++;
    V += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; if (m[2]) Z += m[2] * l / 2;
    for (let i = 0; i < 3; i++) { const k = p[i].join(), h = p[(i + 1) % 3].join(), id = k < h ? k + '|' + h : h + '|' + k, s = kant.get(id) || [0, 0]; s[k < h ? 0 : 1]++; kant.set(id, s); }
  }
  const aapne = [...kant.values()].filter(s => s[0] !== 1 || s[1] !== 1).length, z = t.flatMap(q => q.p.map(p => p[2]));
  return { n, V, vendt, flat, aapne, Z, z0: Math.min(...z), z1: Math.max(...z), nan: t.some(q => [...q.n, ...q.p.flat()].some(x => !Number.isFinite(x))) };
}
const lesDxf = s => { const l = s.split(/\r?\n/), par = []; for (let i = 0; i + 1 < l.length; i += 2) par.push([+l[i], l[i + 1].trim()]); const ringer = []; let r = null, p = null, lukket = 0; for (const [k, v] of par) { if (k === 0) { p = null; if (v === 'POLYLINE') r = []; else if (v === 'VERTEX') r.push(p = [0, 0]); else if (v === 'SEQEND') ringer.push(r); } else if (k === 70 && r && !p && r.length === 0 && v === '1') lukket++; else if (p && k === 10) p[0] = +v; else if (p && k === 20) p[1] = +v; } return { ringer, lukket, par }; };
const lesSvg = s => [...s.matchAll(/ d="M([^"]+)Z"/g)].map(m => m[1].split('L').map(q => q.split(' ').map(Number)));
const fraRinger = r => r.slice(0, -1).reduce((s, q) => s - Math.abs(g.ringArea(q)), Math.abs(g.ringArea(r[r.length - 1])));

const hull = (x, y, r, n = 40) => g.circle(x, y, r, n)[0].reverse();
const former = {
  'rektangel': g.rect(3, -2, .5, .04),
  'plate med tre hull': [...g.rect(0, 0, .3, .12), hull(-.09, .01, .03), hull(0, -.01, .025), [[.05, -.03], [.05, .03], [.12, .03], [.12, -.03]]],
  'konkav stjerne': [Array.from({ length: 14 }, (_, i) => { const r = i % 2 ? .03 : .1, v = i / 14 * 2 * Math.PI; return [r * Math.cos(v), r * Math.sin(v)]; })],
  'ringmutter (hull i midten)': [g.circle(0, 0, .05, 90)[0], hull(0, 0, .049, 90)],
  'mange punkter på rette linjer': [[...Array.from({ length: 20 }, (_, i) => [i * .01, 0]), ...Array.from({ length: 10 }, (_, i) => [.2, i * .01]), ...Array.from({ length: 20 }, (_, i) => [.2 - i * .01, .1]), ...Array.from({ length: 10 }, (_, i) => [0, .1 - i * .01])], ...[0, 1, 2].map(k => { const a = .03 + k * .05; return [[a, .03], [a, .04], [a, .05], [a, .06], [a + .01, .06], [a + .02, .06], [a + .03, .06], [a + .03, .04], [a + .03, .03], [a + .02, .03]]; })],
  'frihåndsstrek som krysser seg selv': g.stroke(Array.from({ length: 80 }, (_, i) => { const t = i / 79 * 2 * Math.PI; return [.15 * Math.sin(t), .1 * Math.sin(2 * t)]; }), .02, .0005)[0],
  'hull som tar borti kanten i ett punkt': [[[0, 0], [.1, 0], [.1, .1], [0, .1]], [[0, .05], [.03, .08], [.06, .05], [.03, .02]]],
  'to hull med felles hjørne': [[[0, 0], [.1, 0], [.1, .1], [0, .1]], [[.02, .05], [.04, .07], [.05, .05], [.04, .03]], [[.05, .05], [.06, .07], [.08, .05], [.06, .03]]],
  'timeglass som møtes i ett punkt': [[[0, 0], [.1, 0], [.05, .05], [.1, .1], [0, .1], [.05, .05]]],
  'randen krysser seg selv': [[[0, 0], [.1, 0], [.1, .1], [.05, -.0002], [0, .1]]],
  'feil vei rundt': [[[0, 0], [0, .1], [.1, .1], [.1, 0]], [[.03, .03], [.06, .03], [.06, .06], [.03, .06]]],
  'stor (12 m)': [...g.rect(0, 0, 12, 1), hull(2, 0, .3)],
  'liten (3 mm)': [...g.rect(0, 0, .003, .002), hull(0, 0, .0005)],
};
const T = .01, sjekkStl = (navn, f, t = T, tolV = 1e-3) => {
  const s = les(stl(f, t)), A = g.area(f) * 1e6, V = A * t * 1e3;
  ok(navn, s.aapne === 0 && s.vendt === 0 && s.flat === 0 && !s.nan && naer(s.V, V, tolV) && s.z0 === 0 && Math.abs(s.z1 - t * 1e3) < 1e-4 && Math.abs(s.Z) < A * 1e-5 + 1e-3, `${s.n} trekanter, ${s.aapne} åpne kanter, ${s.vendt} feil vei, volum ${(100 * Math.abs(s.V / V - 1)).toFixed(4)} % feil`);
};
console.log('STL'); for (const [navn, f] of Object.entries(former)) sjekkStl(navn, f);
{ const s = les(stl(former.rektangel, .01, { skala: 1 })); ok('skala 1 gir meter', naer(s.V, .5 * .04 * .01, 1e-3)); }
{ // tilfeldige former: hakkete ringer på et rutenett (mange punkter på linje), med boltehull og frihåndskutt
  let fr = 7; const r = () => (fr = Math.imul(fr ^ fr >>> 15, 1 | fr) + 0x6d2b79f5 | 0, ((fr ^ fr >>> 14) >>> 0) / 4294967296); let laget = 0, verst = 0, tid = 0;
  for (let k = 0; k < 400; k++) {
    let fl = [g.rect(0, 0, .3, .2)]; const kutt = []; for (let i = 0; i < 1 + r() * 7; i++) { const x = Math.round((r() - .5) * 30) / 100, y = Math.round((r() - .5) * 20) / 100; kutt.push(k % 3 === 0 ? g.rect(x, y, Math.round(1 + r() * 6) / 100, Math.round(1 + r() * 6) / 100) : k % 3 === 1 ? g.circle(x, y, .005 + r() * .03, 6 + Math.floor(r() * 40)) : g.stroke([[x, y], [x + (r() - .5) * .2, y + (r() - .5) * .2], [x + (r() - .5) * .2, y + (r() - .5) * .2]], .004 + r() * .02, .0003)[0]); }
    fl = g.difference(fl[0], kutt, .0003); for (const f of fl) { const t0 = performance.now(), s = les(stl(f, .008)); tid = Math.max(tid, performance.now() - t0); laget++; const V = g.area(f) * 8e6, e = Math.abs(s.V / V - 1); verst = Math.max(verst, e); ok(`· tilfeldig ${k}`, s.aapne === 0 && !s.vendt && !s.flat && (e < 1e-3 || Math.abs(s.V - V) < .5), `${s.aapne} åpne, ${s.vendt} vendt, ${s.flat} flate, ${(e * 100).toFixed(3)} %`); }
  }
  console.log(`ok  ${laget} tilfeldige former med kutt og hull, største volumfeil ${(verst * 100).toFixed(4)} %, tregeste ${tid.toFixed(0)} ms`);
}
for (const [navn, f] of [['tom', []], ['for liten', g.rect(0, 0, 1e-7, 1e-7)], ['to punkter', [[[0, 0], [1, 0]]]]]) { let m = ''; try { stl(f, T); } catch (e) { m = e.message; } ok(`${navn} form gir norsk feilmelding`, m.startsWith('Formen er for liten'), m); }
{ let m = ''; try { stl(former.rektangel, 0); } catch (e) { m = e.message; } ok('uten tykkelse gir norsk feilmelding', m === 'Delen mangler tykkelse.', m); }

console.log('DXF og SVG');
for (const [navn, f] of Object.entries(former)) {
  if (navn === 'randen krysser seg selv') continue; const A = g.area(f) * 1e6, d = lesDxf(dxf(f)), s = lesSvg(svg(f)), b = g.bounds(f), W = (b[2] - b[0]) * 1e3, H = (b[3] - b[1]) * 1e3, bb = g.bounds([d.ringer[d.ringer.length - 1]]);
  ok(navn, d.lukket === f.length && naer(fraRinger(d.ringer), A, 1e-3) && s.length === f.length && naer(fraRinger(s), A, 1e-3) && bb[0] === 0 && bb[1] === 0 && Math.abs(bb[2] - W) < .002 && Math.abs(bb[3] - H) < .002, `${d.ringer.length} lukkede streker, areal ${A.toFixed(1)} mm² mot ${fraRinger(d.ringer).toFixed(1)} (DXF) og ${fraRinger(s).toFixed(1)} (SVG)`);
}
{ const f = [[[0, 0], [.1, 0], [0, .05]]], s = svg(f, { navn: 'Bru <1> & «æøå»' }), p = lesSvg(s)[0]; ok('SVG har opp og ned riktig vei', p[0][1] === 52 && p[2][1] === 2); ok('SVG er i mm med 0,1 mm strek', /width="104mm" height="54mm" viewBox="0 0 104 54"/.test(s) && /stroke-width="0.1"/.test(s)); ok('SVG tåler tegn i navnet', s.includes('<title>Bru &lt;1&gt; &amp; «æøå»</title>')); }

console.log('Mål, navn og bilde');
{ const m = maal(former['plate med tre hull'], .01, 1190), A = g.area(former['plate med tre hull']); ok('mål', naer(m.bredde, .3, 1e-9) && naer(m.hoyde, .12, 1e-9) && naer(m.areal, A, 1e-9) && naer(m.masse, A * .01 * 1190, 1e-9), `${(m.masse * 1e3).toFixed(1)} g`); }
for (const [a, b] of [['Blåbærgrøt på Ås', 'blaabaergroet-paa-aas'], ['Bla\u030a', 'blaa'], ['../../etc/passwd', 'etc-passwd'], ['  ', 'uten-navn'], [null, 'uten-navn'], ['CON', 'con-del'], ['Crème brûlée №2', 'creme-brulee-2'], ['x'.repeat(200), 'x'.repeat(60)]]) ok(`filnavn «${String(a).slice(0, 20)}»`, filnavn(a) === b, filnavn(a).slice(0, 30));
{ const blob = { size: 1 }; let m = ''; try { await png({ toBlob: f => f(null) }); } catch (e) { m = e.message; } ok('png', await png({ toBlob: (f, t) => f(t === 'image/png' && blob) }) === blob && await png({ convertToBlob: async () => blob }) === blob && m.startsWith('Klarte ikke')); }

// Uavhengig kontroll
{ const mappe = mkdtempSync(join(tmpdir(), 'briste-')), liste = [];
  Object.entries(former).forEach(([navn, f], i) => { writeFileSync(join(mappe, i + '.stl'), stl(f, T)); writeFileSync(join(mappe, i + '.dxf'), dxf(f)); liste.push({ navn, A: g.area(f) * 1e6, ringer: f.length, rar: navn === 'randen krysser seg selv' }); }); writeFileSync(join(mappe, 'liste.json'), JSON.stringify(liste));
  const py = `
import json, sys
try:
    import ezdxf, trimesh
except ImportError:
    print('hopper over: ezdxf og trimesh er ikke installert'); sys.exit(0)
from ezdxf.math import area
m = sys.argv[1]; feil = 0
for i, d in enumerate(json.load(open(m + '/liste.json'))):
    s = trimesh.load(f'{m}/{i}.stl'); V = d['A'] * 10
    a = s.is_watertight and s.is_winding_consistent and s.is_volume and abs(s.volume / V - 1) < 1e-3
    doc = ezdxf.readfile(f'{m}/{i}.dxf'); aud = doc.audit(); r = [area([v.dxf.location for v in p.vertices]) for p in doc.modelspace() if p.dxftype() == 'POLYLINE' and p.is_closed]
    b = d['rar'] or (doc.dxfversion == 'AC1009' and not aud.has_errors and not aud.has_fixes and len(r) == d['ringer'] and abs((r[-1] - sum(r[:-1])) / d['A'] - 1) < 1e-3)
    if not (a and b): feil += 1
    print('ok  ' if a and b else 'FEIL', d['navn'] + ':', 'STL', 'tett' if a else f'IKKE tett ({s.is_watertight} {s.is_winding_consistent} {s.volume/V})', ', DXF', 'lest' if b else f'FEIL ({aud.errors} {aud.fixes} {len(r)})')
sys.exit(1 if feil else 0)`;
  const r = spawnSync('python3', ['-I', '-c', py, mappe], { encoding: 'utf8' }); console.log('Uavhengig kontroll med trimesh og ezdxf'); if (r.error) console.log('hopper over: fant ikke python3'); else { console.log(r.stdout.trim()); ok('uavhengig kontroll', r.status === 0, r.stderr.trim().split('\n').pop()); } rmSync(mappe, { recursive: true }); }
console.log(feil ? `${feil} FEIL av ${antall}` : `Alt stemmer (${antall} sjekker)`); process.exit(feil ? 1 : 0);
