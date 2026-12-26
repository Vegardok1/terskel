// Hjelperen: forklarer brudd, lager oppdrag og gir hint. Forklaringene regnes ut av reglene her og stemmer alltid
// med det som skjedde. Finnes Claude i siden, får den tallene og skriver det penere. Alt den svarer, er data:
// tekst vaskes, tall kontrolleres, og oppdrag prøvekjøres før noen får se dem.
import * as G from './geom.js';
import { principal } from './fem.js';
import { MATERIALER, STOFFER } from './materials.js';
import { ren, vaskOppdrag, sjekkOppdrag, oppdragsmodul, KodeFeil } from './share.js';
import { bruk, frist } from './store.js';

export class HjelpFeil extends Error { constructor(m, kode = 'feil') { super(m); this.name = 'HjelpFeil'; this.kode = kode; } }

// ---------- tall og ord ----------
const komma = v => String(v).replace('.', ','), rund = (v, n = 2) => +v.toPrecision(n), stor = s => s.charAt(0).toUpperCase() + s.slice(1);
const tallpar = (a, b) => { const y = rund(b, 3); for (let n = 3; n < 6; n++) { const x = rund(a, n); if (n === 5 || (x !== y && x > y === a > b)) return [komma(x), komma(y)]; } }; // så mange siffer at forskjellen synes, og aldri feil vei
const ganger = v => komma(rund(v, 2)), prosent = v => Math.round(v * 100) + ' %';
const lengde = m => (m < .1 ? komma(rund(m * 1000, 2)) + ' mm' : m < 1 ? komma(rund(m * 100, 2)) + ' cm' : komma(rund(m, 2)) + ' m'), kraft = N => (N < 1000 ? komma(rund(N, 2)) + ' N' : N < 1e6 ? komma(rund(N / 1000, 2)) + ' kN' : komma(rund(N / 1e6, 2)) + ' MN');
const NAVN = { akryl: ['akryl', 'akrylen'], glass: ['glass', 'glasset'], pla: ['PLA-plast', 'plasten'], gran: ['gran', 'treet'], betong: ['betong', 'betongen'], staal: ['stål', 'stålet'], is: ['is', 'isen'], pepperkake: ['pepperkake', 'pepperkaka'] };
const matNavn = m => NAVN[m?.id] || [ren(m?.navn, 30).toLowerCase() || 'materialet', 'materialet'];

// ---------- hva skjedde ----------
// Snittet gjennom p i retning e: hvor tykt det er, og hvor mye av spenningen som er bøying og hvor mye som er rent drag eller trykk.
function snitt(f, s, p, e) {
  const n = [e[1], -e[0]], ds = f.h * .12, inni = q => f.find(p[0] + e[0] * q, p[1] + e[1] * q) >= 0, ende = sg => { let a = 0; for (let q = ds * .4; q < 1e6 * ds; q += ds) { if (!inni(sg * q)) { let lo = a, hi = q; if (!lo && q < ds) return 0; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; inni(sg * m) ? lo = m : hi = m; } return lo; } a = q; } return a; };
  const a = ende(-1), b = ende(1), H = a + b; if (!(H > f.h * .1)) return null; const K = 80, mid = (b - a) / 2; let N = 0, M = 0; for (let i = 0; i < K; i++) { const q = -a + (i + .5) / K * H, v = f.sample(s, 3, p[0] + e[0] * q, p[1] + e[1] * q); if (!v) continue; const sn = v[0] * n[0] * n[0] + 2 * v[2] * n[0] * n[1] + v[1] * n[1] * n[1]; N += sn / K; M += sn * (q - mid) * H / K; }
  const jevn = N, boy = 6 * M / (H * H), her = jevn - boy * mid * 2 / H; // N og boy er spenning i Pa: jevnt fordelt, og ytterst i kanten fra bøyingen
  return { H, jevn, boy, her, der: jevn + boy * mid * 2 / H, andel: Math.abs(boy) / (Math.abs(boy) + Math.abs(jevn) || 1), kant: a < H * .06 || b < H * .06 };
}
// Finnes det et innvendig hjørne, et hakk eller en liten innvendig runding der sprekken startet? Materialet ligger til venstre langs alle ringer.
function form(flate, p, R) {
  let best = 0, bi = -1, rho = 0, sum = 0, len = 0, ring = 0, nd = Infinity, normal = [0, 0];
  flate.forEach((r, k) => r.forEach((q, i) => { const t = r[(i + 1) % r.length], d = G.segDist(p[0], p[1], q[0], q[1], t[0], t[1]); if (d < nd) { nd = d; ring = k; const l = Math.hypot(t[0] - q[0], t[1] - q[1]) || 1; normal = [(t[1] - q[1]) / l, -(t[0] - q[0]) / l]; } }));
  const r = flate[ring], n = r.length; for (let i = 0; i < n; i++) { const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n], d = Math.hypot(b[0] - p[0], b[1] - p[1]); if (d > R) continue; const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1], v = -Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); if (v > 0) { sum += v; len += (Math.hypot(ux, uy) + Math.hypot(vx, vy)) / 2; if (v > best) { best = v; bi = i; rho = (Math.hypot(ux, uy) + Math.hypot(vx, vy)) / 2 / v; } } }
  // Et hjørne av mange små knekker på rad er en runding, og et hull som nesten er en sirkel, er et rundt hull
  const sv = i => { const a = r[(i + 2 * n - 1) % n], b = r[(i + n) % n], c = r[(i + 1) % n]; return -Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])); }, jevn = bi >= 0 && best < .9 && sv(bi - 1) > .3 * best && sv(bi + 1) > .3 * best, rundt = ring && 4 * Math.PI * Math.abs(G.ringArea(r)) > .87 * G.ringLength(r) ** 2;
  const slag = rundt ? 'hull' : best > .42 && !jevn ? (best > 1.95 ? 'hakk' : 'hjorne') : ring ? 'hull' : jevn || (sum > .5 && len > 0) ? 'runding' : null; return { slag, ring, normal, avstand: nd, radius: slag === 'runding' ? (jevn ? rho : len / sum) : 0 };
}
// Kreftene på tingen, slått sammen til noen få steder: støtter (dytter opp eller holder fast) og laster.
function steder(d, ver, rot, B) {
  const P = (d.laster || []).map(l => { const [x, y] = ver([l.x, l.y]), [fx, fy] = rot([l.fx, l.fy]); return { x, y, fx, fy, inni: !!l.inni, m: Math.abs(l.m || 0), slag: !l.inni ? 'stotte' : l.m === undefined ? 'tau' : l.w > B * .02 ? 'feste' : 'bolt', g: 0 }; }); let n = 0;
  P.forEach((p, i) => { if (p.g) return; const st = [i]; p.g = ++n; while (st.length) { const a = P[st.pop()]; P.forEach((b, j) => { if (!b.g && b.slag === a.slag && a.fy * b.fy >= 0 && Math.hypot(a.x - b.x, a.y - b.y) < (a.inni ? .004 : .03) * B) { b.g = n; st.push(j); } }); } });
  const ut = []; for (let g = 1; g <= n; g++) { const L = P.filter(p => p.g === g); let x = 0, y = 0, F = 0, fx = 0, fy = 0; for (const p of L) { const k = Math.hypot(p.fx, p.fy) + 1e-12; x += p.x * k; y += p.y * k; F += k; fx += p.fx; fy += p.fy; } ut.push({ x: x / F, y: y / F, x0: Math.min(...L.map(p => p.x)), x1: Math.max(...L.map(p => p.x)), fx, fy, F: Math.hypot(fx, fy), slag: L[0].slag }); }
  const maks = Math.max(0, ...ut.map(s => s.F)); return ut.filter(s => s.F > .04 * maks || s.slag === 'feste');
}

// Alt vi vet om bruddet, som tall og noen få merkelapper.
export function analyser(h, w) {
  const g = h.grunn || {}, m = h.mat || MATERIALER.akryl, d = h.del, f = d?.fem, S = d?._s || d?.s, a = { slag: g.slag || 'strekk', stot: !!h.stot, slagtyngde: (h.traff?.[0]?.kg || 0) * (w?.g || 9.81), m, sigma: Math.abs(g.sigma || 0), grense: Math.abs(g.grense || m.ft), knekk: g.knekk || 0, stag: !!g.lokal, svai: !!g.svai, hakk: !!g.hakk && g.slag !== 'knekking', kraft: h.kraft || 0, tyngde: (d?.kg || 0) * (w?.g ?? 9.81), hvor: '', arsak: h.stot ? 'stot' : g.slag === 'knekking' ? 'knekking' : 'ukjent' }; if (!f || !S || !d.flate) return a;
  const B = w?.bredde || d.bbox, c = Math.cos(d.a), s = Math.sin(d.a), rot = v => [c * v[0] - s * v[1], s * v[0] + c * v[1]], ver = p => { const q = rot(p); return [d.x + q[0], d.y + q[1]]; }, p = [c * (h.x - d.x) + s * (h.y - d.y), -s * (h.x - d.x) + c * (h.y - d.y)];
  let i = 0, bd = Infinity; for (let k = 0; k < f.n; k++) { const q = (f.x[k] - p[0]) ** 2 + (f.y[k] - p[1]) ** 2; if (q < bd) { bd = q; i = k; } } const s0 = [S[3 * i], S[3 * i + 1], S[3 * i + 2]], [s1, s2, th] = principal(...s0); a.strekk = Math.max(0, s1); a.trykk = Math.max(0, -s2); const dra = a.slag === 'trykk' ? false : a.slag === 'flyt' ? s1 >= -s2 : true, n = dra ? th : th + Math.PI / 2; a.dra = dra;
  const fo0 = form(d.flate, p, f.h), sn = snitt(f, S, p, [-Math.sin(n), Math.cos(n)]) || snitt(f, S, p, fo0.normal); if (sn) { a.H = sn.H; a.andel = sn.andel; a.jevn = sn.jevn; a.N = Math.abs(sn.jevn) * sn.H * d.t; a.M = Math.abs(sn.boy) * sn.H * sn.H * d.t / 6; a.vender = sn.her * sn.der < 0; const topp = Math.max(Math.abs(sn.her), .4 * (Math.abs(sn.jevn) + Math.abs(sn.boy))); a.kt = topp > 0 ? Math.abs(dra ? s1 : s2) / topp : 1; }
  const fo = form(d.flate, p, Math.max(.6 * f.h, Math.min(1.3 * f.h, .3 * (a.H || f.h)))), kant = f.onEdge[i] || fo.avstand < .2 * f.h; a.form = a.hakk ? fo.slag || 'hjorne' : kant && !(fo.slag === 'runding' && a.kt < 1.12) ? fo.slag : null; a.radius = fo.radius; a.hull = d.flate.length - 1; const nv = rot(fo.normal);
  const side = v => (Math.abs(v[1]) > .55 ? (v[1] > 0 ? 'oversiden' : 'undersiden') : Math.abs(v[0]) > .55 ? (v[0] > 0 ? 'høyre side' : 'venstre side') : null), mot = { oversiden: 'undersiden', undersiden: 'oversiden', 'høyre side': 'venstre side', 'venstre side': 'høyre side' }; a.side = kant && !a.form ? side(nv) : null; a.motside = a.side && mot[a.side];

  // Hvilken vei ligger den, og hvor langs den er vi?
  let W = 0, X = 0, Y = 0, xx = 0, yy = 0, xy = 0; for (let k = 0; k < f.n; k++) { W += f.m1[k]; X += f.m1[k] * f.x[k]; Y += f.m1[k] * f.y[k]; } X /= W; Y /= W; for (let k = 0; k < f.n; k++) { const u = f.x[k] - X, v = f.y[k] - Y, q = f.m1[k]; xx += q * u * u; yy += q * v * v; xy += q * u * v; } const [l1, l2, v0] = principal(xx, yy, xy); let ax = rot([Math.cos(v0), Math.sin(v0)]); if (Math.abs(ax[1]) > Math.abs(ax[0]) ? ax[1] < 0 : ax[0] < 0) ax = [-ax[0], -ax[1]];
  const slank = Math.sqrt(l1 / Math.max(l2, 1e-30)); a.retning = slank < 1.7 ? 'klump' : Math.abs(ax[1]) < .55 ? 'ligger' : Math.abs(ax[1]) > .85 ? 'star' : 'skra'; const P = d.flate[0].map(q => { const v = ver(q); return v[0] * ax[0] + v[1] * ax[1]; }), lo = Math.min(...P), L = Math.max(...P) - lo, u = (h.x * ax[0] + h.y * ax[1] - lo) / L; a.L = L; a.snittH = d.areal / L;
  const st = steder(d, ver, rot, B); a.steder = st; const H = a.H || L * .1, fest = st.filter(q => q.slag === 'feste').sort((q, r) => Math.hypot(q.x - h.x, q.y - h.y) - Math.hypot(r.x - h.x, r.y - h.y))[0], opp = st.filter(q => q.fy > 0 && Math.abs(q.fy) > .5 * Math.abs(q.fx)).sort((q, r) => q.x - r.x), ned = st.filter(q => q.fy < 0 && q.slag !== 'feste'), egenvekt = !ned.length || ned.reduce((t, q) => t - q.fy, 0) < .35 * opp.reduce((t, q) => t + q.fy, 0); a.egenvekt = egenvekt;
  let langs = ''; const vedFeste = fest && Math.hypot(fest.x - h.x, fest.y - h.y) < .6 * H + .06 * B, ord = q => ({ stotte: ['støtta', 'støttene'], tau: ['tauet', 'tauene'], bolt: ['bolten', 'boltene'], feste: ['festet', 'festene'] })[q.slag];
  if (a.stot) langs = a.retning === 'klump' ? '' : u > .38 && u < .62 ? 'midt på' : u < .15 || u > .85 ? 'nær enden' : '';
  else if (vedFeste) { langs = 'ved festet'; a.ved = 'feste'; }
  else if (a.retning === 'ligger' && opp.length && a.slag !== 'knekking') {
    const v = opp.filter(q => q.x <= h.x).pop(), r = opp.find(q => q.x > h.x), naer = [v, r].filter(Boolean).sort((q, t) => Math.abs(q.x - h.x) - Math.abs(t.x - h.x))[0], gap = v && r ? r.x - v.x : L, dn = Math.max(0, naer.x0 - h.x, h.x - naer.x1), slags = v && r && v.slag !== r.slag ? 'støttene' : ord(naer)[1];
    if (dn < Math.max(.35 * H, .07 * gap)) { langs = (naer.slag === 'stotte' ? (a.side === 'undersiden' ? 'ved ' : 'over ') : 'ved ') + ord(naer)[0]; a.ved = 'stotte'; } else if (v && r) { const k = (h.x - v.x) / gap; a.mellom = k; langs = k > .36 && k < .64 ? `midt mellom ${slags}` : `mellom ${slags}, nærmest ${k < .5 ? 'den venstre' : 'den høyre'}`; if (slags === 'tauene' || slags === 'boltene' || slags === 'festene') langs = langs.replace('den venstre', 'venstre').replace('den høyre', 'høyre'); } else { langs = `utenfor ${ord(naer)[0]}`; a.ved = 'utenfor'; }
  } else if (a.retning === 'star' || a.retning === 'skra') langs = a.side === 'oversiden' || a.side === 'undersiden' || (a.form && a.retning === 'skra') ? '' : u > .85 ? 'øverst' : u < .15 ? 'nederst' : u > .4 && u < .6 ? 'midt på' : u > .5 ? 'litt over midten' : 'litt under midten';
  else if (a.retning === 'ligger') langs = u < .15 ? 'nær venstre ende' : u > .85 ? 'nær høyre ende' : u > .38 && u < .62 ? 'midt på' : '';
  const last = st.filter(q => q.slag === 'stotte').map(q => ({ q, d: Math.hypot(Math.max(0, q.x0 - h.x, h.x - q.x1), q.y - h.y) })).sort((q, r) => q.d - r.d)[0]; a.underLast = !!last && last.d < Math.max(1.6 * w.lapp || .013 * B, 1.1 * f.h, .3 * H);
  const formord = { hjorne: fo.ring ? 'i hjørnet av hullet' : 'i det innvendige hjørnet', hakk: 'i bunnen av hakket', hull: a.hull > 1 ? 'i kanten av et av hullene' : 'i kanten av hullet', runding: 'i den innvendige rundingen' }[a.form]; a.hvor = [formord || (a.side ? 'på ' + a.side : kant ? 'i kanten' : 'inni'), langs].filter(Boolean).join(', ');

  // Hvorfor akkurat der?
  a.snittlast = Math.max(Math.abs(sn?.her || 0), Math.abs(sn?.der || 0)); a.klem = a.kraft / (a.snittH * d.t); // spenningen i snittet sett bort fra spissen, og trykket gjennom hele tingen
  if (a.stot || a.slag === 'knekking') return a; a.sammen = !a.hakk && a.slag !== 'flyt' && Math.max(a.strekk / m.ft, a.trykk / m.fc) < .985;
  a.ene = st.filter(q => q.slag === 'feste').length === 1 && !opp.some(q => q.slag !== 'feste'); a.arsak = a.hakk ? a.form : a.form === 'hull' && a.H < .3 * a.snittH && (a.kt || 1) < 1.5 ? 'hullsmal' : a.underLast && !dra && a.kt > 1.25 ? 'last' : a.form && (a.kt || 1) > 1.12 ? a.form : (a.kt || 1) > 1.7 ? (a.underLast ? 'lastkant' : 'lokal') : a.H < .62 * a.snittH && a.retning !== 'klump' ? 'smal' : a.andel > .55 && a.vender ? 'boy' : a.jevn > 0 && a.slag !== 'trykk' ? 'drag' : a.jevn < 0 && a.slag !== 'strekk' ? 'trykk' : 'ukjent'; return a;
}

// ---------- forklaringen fra reglene ----------
export function forklarRegel(h, w) {
  const a = analyser(h, w), [mat, bestemt] = matNavn(a.m), [x, y] = tallpar(a.sigma / 1e6, a.grense / 1e6), hva = { strekk: 'strekket', trykk: 'trykket', flyt: 'spenningen', knekking: 'strekket' }[a.slag] || 'spenningen', hvor = a.hvor ? ' ' + a.hvor : '', enhet = `${x} MPa (newton på hver kvadratmillimeter)`, taler = a.slag === 'flyt' ? `${mat} gir etter og blir varig bøyd ved ${y}` : `${mat} tåler ${y}`, ligger = a.retning === 'ligger', tykk = ligger ? 'høyere' : 'bredere', H = a.H ? lengde(a.H) : '';
  const deler = a.sammen ? `strekket var ${prosent(a.strekk / a.m.ft)} av det ${mat} tåler, og trykket på tvers ${prosent(a.trykk / a.m.fc)}, og sammen ble det for mye` : null, start = a.sammen ? `Den røk${hvor}: ${deler}.` : `${stor(hva)} ble ${enhet}${hvor}, og ${taler}.`;
  const mye = a.kt > 1.25 && a.kt < 12 ? `: ${ganger(a.kt)} ganger så mye som i en jevn form` : ''; let kort, lang;
  if (a.slag === 'knekking' && a.svai) {
    kort = 'Den svaiet over ende: beina bøyde seg, og alt gled til siden.'; lang = `Dette kalles svai. ${a.knekk >= 1 ? `Lasten var ${ganger(Math.max(1.01, rund(a.knekk, 2)))} ganger det` : `Lasten var kommet til ${prosent(a.knekk)} av det`} en ramme uten skråstag tåler før den legger seg. En firkant kan bli skjev uten at noe blir lengre, men en trekant kan ikke det. Sett inn ett skråstag fra en fot til motsatt hjørne.`;
  } else if (a.slag === 'knekking') {
    const en = a.stag ? 'et så slankt stag' : 'en så slank ting', k = a.knekk >= 1 ? `Lasten var ${a.knekk < 1.1 ? 'akkurat over' : `${ganger(rund(a.knekk, 3))} ganger`} det ${en} tåler før ${a.stag ? 'det' : 'den'} bøyer ut` : `Lasten var kommet til ${prosent(a.knekk)} av det ${en} tåler før ${a.stag ? 'det' : 'den'} bøyer ut`;
    kort = `${a.stag ? 'Ett stag var for slankt: det' : 'Den var for slank: den'} bøyde ut til siden og knakk${a.klem < .6 * a.m.fc ? `, selv om trykket bare var ${prosent(a.klem / a.m.fc)} av det ${mat} tåler` : ''}.`;
    lang = `Dette kalles knekking${a.stag ? ', og det var ett stag som ga etter' : ''}. ${k}, og da vokser bøyen av seg selv til ${a.stag ? 'det' : 'den'} ryker. Styrken til materialet er ikke problemet, det er slankheten. Gjør ${a.stag ? 'det tykkere (dobbelt så tykt' : 'den tykkere (dobbelt så tykk'} tåler åtte ganger så mye), kortere, eller støtt ${a.stag ? 'det' : 'den'} på midten.`;
  } else if (a.hakk) { // spissen er så skarp at det er bruddseigheten som avgjør, ikke spenningen: ikke sammenlign den med grensa
    const sving = a.form === 'hull' || a.form === 'runding', del = a.snittlast / a.m.ft, ellers = del > 0 && del < .02 ? `, selv om det nesten ikke er spenning ellers i snittet` : del > 0 && del < .6 ? `, selv om spenningen ellers i snittet ${del < .35 ? 'bare ' : ''}er rundt ${komma(rund(a.snittlast / 1e6))} MPa (newton på hver kvadratmillimeter) og ${mat} tåler ${y}` : '';
    kort = `${a.stot ? `${stor(bestemt)} tålte ikke støtet: sprekken startet` : 'Sprekken startet'}${hvor}, der ${sving ? 'svingen er så krapp' : 'spissen er så skarp'} at stoffet rives opp.`;
    lang = `${a.stot ? 'Da støtet kom, startet sprekken' : 'Sprekken startet'}${hvor}. ${sving ? 'Når kreftene må gjennom en så krapp sving, samler de seg innerst' : 'Et skarpt innvendig hjørne samler kreftene i ett punkt'}, og da rives stoffet opp${ellers}. Det er formen som er problemet, ikke tykkelsen. ${a.form === 'hakk' ? 'Bor et rundt hull i enden av hakket, så får kreftene en slakere sving.' : sving ? 'Gjør svingen større, eller flytt den dit det er lite spenning.' : `Rund av hjørnet${a.H ? `, gjerne med ${lengde(rund(.25 * a.H, 1))} radius` : ''}, eller bor et rundt hull i enden av sprekken.`}`;
  } else if (a.stot) {
    const skjor = ['glass', 'is', 'betong', 'pepperkake'].includes(a.m.id), F = a.kraft > 0 ? ` Støtet kom opp i omtrent ${kraft(a.kraft)}${a.slagtyngde > 0 && a.kraft > 3 * a.slagtyngde ? `, ${ganger(a.kraft / a.slagtyngde)} ganger tyngden av det som traff` : ''}.` : '';
    kort = `${stor(bestemt)} tålte ikke støtet: ${deler ? 'strekk og trykk ble for mye til sammen' : `${hva} ble ${x} MPa${hvor}, og ${taler}`}.`; lang = `${start} Når noe bråstopper, kommer hele kraften på et øyeblikk og blir mye større enn vekta alene.${F} Halvér fallhøyden, så blir det halvparten så mye energi i støtet${skjor ? `, eller bruk akryl, som tåler støt bedre enn ${mat}` : ''}.`;
  } else {
    kort = a.slag === 'flyt' ? `${stor(bestemt)} ga etter${hvor}: spenningen ble ${x} MPa, og grensa er ${y}.` : a.sammen ? `Den røk${hvor}: strekk og trykk på en gang ble for mye.` : `${a.slag === 'trykk' ? 'Den ble knust' : a.form ? 'Sprekken startet' : 'Den røk'}${hvor}: ${hva} ble ${x} MPa, og ${taler}.`;
    const boyd = a.andel > .55 && a.vender, sider = a.side && boyd ? `Den ble bøyd, så ${a.side} ble ${a.dra ? 'dratt ut' : 'klemt sammen'} og ${a.motside} ${a.dra ? 'klemt sammen' : 'dratt ut'}` : 'Den ble bøyd, så den ene siden ble dratt ut og den andre klemt sammen';
    const der = a.ved === 'feste' ? `. Ved festet er bøyingen størst, for der ${a.ene ? 'er armen ut til lasten lengst' : 'får den ikke dreie seg'}` : a.mellom > .36 && a.mellom < .64 && a.H > .85 * a.snittH ? `, og midt mellom støttene er bøyingen størst` : '', hoy = `Gjør den ${tykk} akkurat der: dobbelt så ${ligger ? 'høy' : 'bred'} tåler fire ganger så mye bøying.`, r = H && lengde(rund(.25 * a.H, 1));
    const [hvorfor, rad] = {
      hjorne: [`Kreftene må svinge rundt hjørnet, og da samler de seg innerst${mye}.`, `Rund av hjørnet, gjerne med ${r} radius, så svingen blir slakere.`], hakk: [`Kreftene må gå rundt hakket, og da samler de seg i bunnen av det${mye}.`, 'Fyll igjen hakket, eller gjør bunnen rund og vid.'],
      hull: [`Kreftene må gå rundt hullet, og da samler de seg i kanten av det${mye}.`, 'Gjør hullet mindre, eller flytt det dit det er lite spenning.'], runding: [`Kreftene må svinge her, og da samler de seg innerst i svingen${mye}.`, 'Gjør rundingen større, så svingen blir slakere.'],
      hullsmal: [`Hullet tar så mye plass at det bare er ${H} igjen ved siden av det, og alt må gjennom der.`, 'Gjør hullet mindre, eller hele delen bredere der hullet er.'],
      smal: [`${boyd ? 'Den ble bøyd' : `Den ble ${a.jevn > 0 ? 'dratt i begge ender' : 'klemt sammen'} med omtrent ${kraft(a.N || a.kraft)}`}, og akkurat her er den smal: ${H}, mot ${lengde(a.snittH)} i gjennomsnitt.`, boyd ? hoy : `Gjør den bredere der, for eksempel ${lengde(a.H * 2)}.`],
      boy: [`${sider}${der}.`, a.ved === 'utenfor' || (a.ved === 'stotte' && a.side === 'oversiden') ? `Flytt støtta nærmere lasten, eller gjør den ${tykk} over støtta.` : hoy],
      drag: [`Den ble dratt i begge ender med omtrent ${kraft(a.N || a.kraft)}, og alt må gjennom ${H || 'det smaleste stedet'}.`, 'Gjør den bredere: dobbelt så bred tåler dobbelt så mye drag.'], trykk: [`Den ble klemt sammen med omtrent ${kraft(a.N || a.kraft)}, og alt må gjennom ${H || 'det smaleste stedet'}.`, 'Gjør den bredere: dobbelt så bred tåler dobbelt så mye trykk.'],
      lastkant: ['Lasten trykker på et lite område, og rett ved siden av blir stoffet dratt ut til siden. Derfor sprekker det i overflata.', 'La lasten hvile på en større flate, så den sprer seg.'], lokal: ['Kreftene samlet seg i et lite område akkurat der, mye mer enn i resten av snittet.', 'Gjør overgangen der jevnere, så kreftene får spre seg.'],
      last: ['Hele lasten treffer på et lite område, så trykket rett under blir høyt.', 'La lasten hvile på en større flate, så den sprer seg.'],
    }[a.arsak] || ['Kreftene ble større enn det er stoff til å ta imot.', 'Gjør den tykkere akkurat der.'];
    const tillegg = a.form && a.arsak === a.form && boyd && a.ved === 'feste' ? ' Ved festet er bøyingen også størst.' : ''; lang = `${start} ${hvorfor}${tillegg} ${rad}`;
  }
  return { kort, lang, a };
}

// ---------- oppdrag fra Claude ----------
// Claude får tegne med enkle former i stedet for lange punktlister. Her blir de til flater.
function utvidTing(o, B) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return o; const { boks, sirkel, mangekant, strek, tykk, hull, ...r } = o, tall = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite), en = q => { if (tall(q.boks, 4)) { const [a, b, c, d] = q.boks, x = [Math.min(a, c), Math.max(a, c)], y = [Math.min(b, d), Math.max(b, d)]; return [[[x[0], y[0]], [x[1], y[0]], [x[1], y[1]], [x[0], y[1]]]]; } if (tall(q.sirkel, 3)) return G.circle(...q.sirkel, 36); if (Array.isArray(q.mangekant) && q.mangekant.length < 200 && q.mangekant.every(p => tall(p, 2))) return [q.mangekant]; return null; };
  if (r.flate) return r; let f = en(o); if (!f && Array.isArray(strek) && strek.length > 1 && strek.length < 100 && strek.every(p => tall(p, 2)) && tykk > 0) f = strek.length === 2 ? G.beam(...strek, tykk) : G.stroke(strek, tykk, B * 2e-4)[0];
  if (f && Array.isArray(hull)) { const u = G.difference(f, hull.slice(0, 40).map(en).filter(Boolean), B * 2e-4); f = u.sort((a, b) => G.area(b) - G.area(a))[0] || f; } return f ? { ...r, flate: f } : r;
}
export function utvid(o) { if (!o || typeof o !== 'object') return o; const B = o.scene?.bredde > 0 ? o.scene.bredde : 1.2, bit = b => (b && Array.isArray(b.ting) ? { ...b, ting: b.ting.slice(0, 200).map(t => utvidTing(t, B)) } : b); return { ...o, scene: bit(o.scene), start: bit(o.start), losning: bit(o.losning) }; }

export const EKSEMPLER = [
  { navn: 'Over gjelet', tekst: 'Loddet på 20 kg skal bli stående i lufta over gjelet i fem sekunder.', hint: ['Loddet trenger noe som når fra den ene klippen til den andre.', 'En planke på høykant tåler mer enn en som ligger flatt.'], laer: 'En bjelke tåler fire ganger så mye når den er dobbelt så høy.',
    scene: { bredde: 1.2, g: 9.81, t: .01, mat: 'gran', ting: [{ type: 'fast', boks: [-.6, 0, -.25, .2] }, { type: 'fast', boks: [.25, 0, .6, .2] }, { type: 'lodd', merke: 'lodd', x: 0, y: .27, kg: 20 }], ledd: [] }, mat: ['gran'], maksKg: .4, verktoy: ['strek', 'frihand', 'boks', 'sirkel', 'kutt', 'bolt', 'tau'], sone: [-.4, .1, .4, .6], start: null, mal: [{ type: 'hold', merke: 'lodd', sek: 5 }, { type: 'hel' }], losning: { ting: [{ type: 'del', mat: 'gran', boks: [-.3, .2, .3, .24] }], ledd: [] } },
  { navn: 'Hyllekneet', tekst: 'Pressa skal nå 300 N uten at noe ryker. Veggen til venstre er det eneste som står fast.', hint: ['Fest knekten i veggen to steder.', 'Tykkest inn mot veggen, der bøyingen er størst.'], laer: 'Bøyingen vokser med avstanden til lasten, så innerst trengs det mest.',
    scene: { bredde: .8, g: 9.81, t: .01, mat: 'akryl', ting: [{ type: 'fast', boks: [-.4, 0, -.2, .5] }, { type: 'presse', merke: 'presse', x: .05, y: .45, bredde: .04, rate: 100, maks: 300 }], ledd: [] }, mat: ['akryl', 'pla'], maksKg: .6, verktoy: ['strek', 'boks', 'sirkel', 'kutt', 'bolt', 'feste'], sone: [-.28, .05, .2, .44], start: null, mal: [{ type: 'last', merke: 'presse', N: 300 }, { type: 'hel' }],
    losning: { ting: [{ type: 'del', mat: 'akryl', mangekant: [[-.26, .2], [-.2, .2], [.08, .33], [.08, .38], [-.26, .38]] }], ledd: [{ type: 'feste', x: -.23, y: .35 }, { type: 'feste', x: -.23, y: .24 }] } },
];
const FORMAT = () => `Du lager oppdrag til «Bære eller briste», et fysikkspill i to dimensjoner. Spilleren tegner deler av ekte materialer. De faller, bæres og brister slik de ville gjort i virkeligheten. Svar bare med ett JSON-objekt, uten forklaring.

Enheter: meter, kilo, newton, sekunder. x går mot høyre, y peker opp, og bakken i scenen velger du selv. Skjermen viser «bredde» meter fra −bredde/2 til bredde/2. Hold alt mellom y = 0 og 0,55 · bredde. Alle delene er plater med tykkelse t.

Felter:
- navn (høyst 30 tegn), tekst (én–to korte setninger om hva spilleren skal), hint (to korte hint som ikke røper løsningen), laer (én setning om ideen bak). Alt på norsk bokmål, vanlige ord.
- scene: { bredde, g: 9.81, t, mat, ting, ledd }. Alt her er låst. Gi «merke» til det målene peker på. Valgfritt jordskjelv: skjelv: { a: styrke i g (0.1–0.8), f: svingninger per sekund (0.5–2.5), sek: varighet (3–7), om: ventetid (1) }; la «hold» vare lenger enn om + sek.
- mat: materialer spilleren kan bruke. maksKg: største vekt spilleren kan bruke, eller null. sone: [x0, y0, x1, y1] der spilleren kan tegne. start: null, eller { ting, ledd } som spilleren får utdelt og kan skjære i.
- verktoy: noen av strek, frihand, boks, sirkel, kutt, bolt, feste, tau.
- mal: ett eller flere av { type: 'hold', merke, sek } (tingen skal ikke falle, sek er høyst 30), { type: 'fram', merke, x } (bilen skal forbi x), { type: 'last', merke, N } (pressa skal nå N newton), { type: 'brudd', x, y, r } (noe skal ryke bare inni sirkelen), { type: 'hel' } (ingenting av spillerens skal ryke), { type: 'under', kg }.
- losning: { ting, ledd }: spillerens del av en løsning som virker. Den blir prøvekjørt, og må klare alle målene.

Ting: { type: 'fast' eller 'del', mat (bare del), og én form: boks: [x0, y0, x1, y1], sirkel: [x, y, r], mangekant: [[x, y], …] mot klokka, eller strek: [[x, y], …] med tykk }, eventuelt hull: [{ boks } eller { sirkel }].
{ type: 'lodd', x, y, kg } der y er undersiden. { type: 'kule', x, y, kg } der y er midten. { type: 'bil', x, y, kg, fart } der y er bakken den står på; den er 0,15 · bredde lang. { type: 'presse', x, y, bredde, rate, maks } der x, y er spissen; den går nedover og presser stadig hardere.
Ledd: { type: 'bolt', x, y } (hengsel) og { type: 'feste', x, y } (stivt) fester de to øverste tingene i punktet til hverandre. { type: 'tau', a: [x, y], b: [x, y] } tåler bare drag.

Materialer (strekk og trykk de tåler i MPa, tetthet i kg/m³): ${STOFFER.map(i => MATERIALER[i]).map(m => `${m.id} ${rund(m.ft / 1e6, 3)}/${rund(m.fc / 1e6, 3)}${m.fy ? ` (flyter ved ${m.fy / 1e6})` : ''}, ${m.rho}`).join('; ')}.

Regler:
- Regn på det: en bjelke med lengde L, høyde h og tykkelse t som bærer kraften F på midten, får strekket 1,5·F·L/(t·h²). Løsningen skal ligge på 30–60 % av det materialet tåler, og en for tynn løsning skal ryke.
- Uten hjelp fra spilleren skal oppdraget ikke klare seg selv. Loddet som skal holdes, svever der det slippes fra, høyst 2 cm over der løsningen tar imot det.
- Delene i scenen må stå i ro av seg selv. Ingen ting får overlappe hverandre. Bil og last må ha fri vei.
- Alt i løsningen må ligge inni sonen, bruke lovlige materialer og veie mindre enn maksKg.`;

const pust = () => new Promise(r => setTimeout(r, 0));
// Kjører et oppdrag på ordentlig før noen får det. Gir null når det holder mål, ellers en setning om hva som er galt.
export async function provekjor(o, M, { signal, sek = 40 } = {}) {
  const kjor = async (w, gang, slutt) => { w.budsjett = 1e9; let t0 = Date.now(); for (let i = 0; i < slutt * 60; i++) { w.step(1 / 60); if (gang(1 / 60) === false) return; if (Date.now() - t0 > 24) { await pust(); if (signal?.aborted) throw new HjelpFeil('Avbrutt.', 'cancelled'); t0 = Date.now(); } } }, tomt = { ting: [], ledd: [] }, antall = L => L.reduce((n, t) => n + (t.type === 'bil' ? 3 : 1), 0);
  const tom = M.bygg(o, tomt); if (tom.ting.length !== antall(o.scene.ting)) return 'En av tingene i scenen er for liten eller har en ugyldig form.'; if (tom.ledd.length !== o.scene.ledd.length) return 'Et ledd i scenen treffer ingen ting.';
  for (const m of o.mal) if (m.merke && ![...o.scene.ting, ...(o.start?.ting || [])].some(t => t.merke === m.merke)) return `Målet peker på merket «${m.merke}», men ingen ting i scenen har det.`;
  { // lodd, kuler, biler og presser kan falle og kjøre, men alt annet skal stå i ro
    const w = M.bygg(o, tomt), merker = new Set(o.mal.map(m => m.merke).filter(Boolean)), med = new Set(w.ting.filter(t => merker.has(t.merke))); for (let n = 0; n !== med.size;) { n = med.size; for (const l of w.ledd) for (const [p, q] of [[l.a, l.b], [l.b, l.a]]) if (med.has(p) && q?.dyn) med.add(q); } /* hjulene på ei vogn som skal rulle, ruller med */ for (const t of [...w.ting]) if (w.ting.includes(t) && (med.has(t) || t.type !== 'del' && t.type !== 'fast')) w.remove(t); const dyn = w.ting.filter(t => t.dyn).map(t => ({ t, x: t.x, y: t.y }));
    if (dyn.length) { let f = null; await kjor(w, () => { if (w.drain().some(h => h.type === 'brudd')) f = 'Noe i scenen ryker av seg selv, før spilleren har gjort noe.'; else if (dyn.some(q => !w.ting.includes(q.t) || Math.hypot(q.t.x - q.x, q.t.y - q.y) > .04 * w.bredde)) f = 'Noe i scenen faller eller flytter seg av seg selv.'; return !f; }, 1.5); if (f) return f; }
  }
  { const w = M.bygg(o), r = new M.Runde(o, w); let s; await kjor(w, dt => { s = r.step(dt); w.drain(); return s.status === 'gar'; }, sek); if (s.status === 'klart') return 'Oppdraget blir klart uten at spilleren gjør noe.'; }
  const l = o.losning; if (!l?.ting.length && !l?.ledd.length) return 'Løsningen mangler.'; const z = o.sone, e = o.scene.bredde * .005;
  for (const t of l.ting) { if ((t.mag && o.verktoy.includes('magnet')) || (t.loft && o.verktoy.includes('ballong'))) continue; if (t.type !== 'del') return 'Løsningen kan bare ha deler, ikke lodd eller faste ting.'; if (o.mat.length && !o.mat.includes(t.mat ?? o.mat[0])) return `Løsningen bruker ${matNavn(MATERIALER[t.mat])[0]}, men det er ikke lov i oppdraget.`; if (z && !t.lokal && t.flate[0].some(p => p[0] < z[0] - e || p[1] < z[1] - e || p[0] > z[2] + e || p[1] > z[3] + e)) return 'En del av løsningen ligger utenfor sonen.'; }
  const medfoelger = k => (k.type === 'feste' && o.verktoy.includes('magnet')) || (k.type === 'tau' && !k.k && o.verktoy.includes('ballong')); // magneten limes fast, og ballongen har snor
  for (const k of l.ledd) if (!medfoelger(k) && (!o.verktoy.includes(k.k ? 'fjaer' : k.type) && !(k.type === 'bolt' && o.verktoy.includes('tannhjul')) && !o.start?.ledd.some(q => q.type === k.type))) return `Løsningen bruker ${k.type}, men det er ikke blant verktøyene.`;
  const w = M.bygg(o, l), n0 = w.ting.length, l0 = w.ledd.length, r = new M.Runde(o, w); if (n0 !== antall(o.scene.ting) + l.ting.length) return 'En av delene i løsningen er for liten eller har en ugyldig form.'; if (l0 !== o.scene.ledd.length + l.ledd.length) return 'Et ledd i løsningen treffer ingen ting.';
  let s, b = null; await kjor(w, dt => { s = r.step(dt); for (const h of w.drain()) if (h.type === 'brudd') b ||= forklarRegel(h, w).kort; return s.status === 'gar'; }, Math.max(sek, ...o.mal.map(m => (m.sek || 0) + 5))); if (s.status !== 'klart') return `Løsningen klarte det ikke. ${s.hvorfor || 'Den ble ikke ferdig i tide.'}${b ? ' ' + b : ''}`;
  const kg = s.kg ?? w.masse(); if (o.maksKg && o.maksKg < kg * 1.15) o.maksKg = rund(kg * 1.5, 2); const tak = v => (o.maksKg ? Math.min(v, o.maksKg) : v); o.stjerner = [rund(tak(kg * 1.4), 3), rund(kg * 1.08, 3)]; return null; // den prøvde løsningen gir tre stjerner
}

// ---------- hint ----------
function tipsRegel(o, w, i) {
  const D = w ? w.ting.filter(t => t.type === 'del' && !t.laast) : [], kg = D.reduce((s, t) => s + t.kg, 0), verst = D.reduce((a, t) => (t.bruk > (a?.bruk || 0) ? t : a), null), ut = []; if (!D.length) return 'Begynn med lasten: hvilken vei kan kraften gå fra den og ned i noe som står fast?';
  if (o.maksKg && kg > o.maksKg) ut.push(`Det er ${komma(rund(kg / o.maksKg * 100 - 100, 2))} % for tungt. Ta bort stoff der det er lite spenning.`); if (verst?.bruk > .5) ut.push(`Den delen som sliter mest, bruker ${prosent(verst.bruk)} av det den tåler. Der trengs det mer høyde, ikke bare mer stoff.`);
  return ut.length ? ut[i % ut.length] : o.hint?.length ? o.hint[i % o.hint.length] : 'Slipp og se hvor fargene samler seg. Der trengs det mer.';
}

// ---------- Claude ----------
const STENGT = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']);
const TEKST = { not_granted: 'Claude har ikke fått lov til å hjelpe her.', sampling_disabled: 'Claude er ikke tilgjengelig for kontoen din.', rate_limited: 'Claude har fått for mange spørsmål. Vent litt og prøv igjen.', session_expired: 'Du må logge inn på nytt for å bruke Claude.', refused: 'Claude ville ikke lage dette. Prøv å ønske deg noe annet.', cancelled: 'Avbrutt.', sen: 'Claude brukte for lang tid. Prøv igjen.' };
const feilAv = e => (e instanceof HjelpFeil ? e : new HjelpFeil(TEKST[e?.code] || (STENGT.has(e?.code) ? 'Claude er ikke tilgjengelig her.' : 'Claude svarte ikke. Prøv igjen om litt.'), e?.code || 'feil'));
const tallI = s => [...String(s).matchAll(/\d+(?:[.,]\d+)?/g)].map(m => +m[0].replace(',', '.'));
const sammeTall = (svar, kilde) => { const K = [...tallI(kilde), 2, 3, 4]; return tallI(svar).every(v => K.some(k => Math.abs(k - v) <= Math.max(1e-9, .006 * Math.abs(k)))); }; // Claude får ikke finne på tall

export class Hjelper {
  // Claude kan komme senere enn dette. klar blir da sann, og lytterne får vite det.
  static async apne({ claude, vent = 3000, modul, frister } = {}) { const C = new Hjelper(); Object.assign(C, { frister: { forst: 45000, svar: 20000, oppdrag: 280000, ...frister }, sample: null, modul, stengt: false, _apen: false, _lyttere: new Set(), _svar: new WeakMap(), _hint: new Map(), _opptatt: false, _forst: true }); C.koblet = bruk('sample', claude).then(s => { C.sample = typeof s === 'function' ? s : null; if (C._apen && C.sample) C._si(); }); await frist(C.koblet, vent); C._apen = true; return C; }
  get klar() { return !!this.sample && !this.stengt; }
  lytt(f) { this._lyttere.add(f); return () => this._lyttere.delete(f); }
  _si() { for (const f of this._lyttere) try { f(this.klar); } catch { /* lytterens sak */ } }
  // Ett spørsmål med tidsgrense. Bruker den som ser på sin egen kvote, så spør bare når noen har bedt om det.
  async _spor(inn, { ms, json, ...o }, signal) {
    const c = new AbortController(), stopp = () => c.abort(); let sen = false; if (signal?.aborted) throw { code: 'cancelled' }; signal?.addEventListener('abort', stopp); const t = setTimeout(() => { sen = true; c.abort(); }, ms);
    try { const p = json ? this.sample.json(inn, { ...o, signal: c.signal }) : this.sample(inn, { ...o, signal: c.signal }); return await Promise.race([p, new Promise((_, nei) => c.signal.addEventListener('abort', () => nei({ code: 'cancelled' })))]); }
    catch (e) { if (STENGT.has(e?.code)) { this.stengt = true; this._si(); } throw sen ? { code: 'sen' } : e; } finally { clearTimeout(t); signal?.removeEventListener('abort', stopp); }
  }

  // Bare reglene, med en gang og uten å spørre noen. Bruk denne når et brudd skal forklares uten at noen har trykket.
  regel(h, w) { try { const { kort, lang } = forklarRegel(h, w); return { kort, lang }; } catch { return { kort: 'Kreftene ble større enn materialet tåler.', lang: 'Kreftene ble større enn materialet tåler. Gjør den tykkere der den røk.' }; } }
  // Reglene først, så en bedre lang fra Claude når den finnes. naar({ kort, lang }) kalles straks med reglenes svar.
  async forklar(h, w, { naar, signal, claude = true } = {}) {
    const r = this.regel(h, w); if (typeof naar === 'function') try { naar(r); } catch { /* visningens sak */ } if (!claude || !this.klar || this._opptatt) return r; if (h && this._svar.has(h)) return { ...r, lang: this._svar.get(h) }; this._opptatt = true;
    try {
      const a = analyser(h, w), mpa = v => rund(v / 1e6, 3), fakta = { materiale: matNavn(a.m)[0], strekkfasthet_MPa: mpa(a.m.ft), trykkfasthet_MPa: mpa(a.m.fc), type: a.slag, stot: a.stot, sted: a.hvor, spenning_MPa: mpa(a.sigma), grense_MPa: mpa(a.grense), ...(a.H && { tverrsnitt: lengde(a.H) }), ...(a.kraft && { kraft: kraft(a.kraft) }), ...(a.knekk > .5 && { last_delt_paa_knekklast: rund(a.knekk, 3) }) };
      const svar = await this._spor(`En konstruksjon i et byggespill røk. Forklar hvorfor til en som ikke kan faget. Skriv to til fire korte setninger på norsk bokmål, i ren tekst uten overskrift, punkter eller anførselstegn. Bruk enkle ord, og forklar et fagord hvis du må bruke det. Bruk bare tallene under, uendret, og ikke regn ut nye. Ikke gi andre årsaker enn den som står her. Avslutt med det samme rådet.\n\nTall: ${JSON.stringify(fakta)}\nForklaringen fra beregningen: ${r.lang}`, { ms: this._forst ? this.frister.forst : this.frister.svar }, signal); this._forst = false;
      const t = ren(svar?.text, 700), ok = t.length > 40 && t.length < 690 && !svar.truncated && !/[*#`{}]|https?:/.test(t) && sammeTall(t, r.lang + ' ' + JSON.stringify(fakta)); if (!ok) return r; if (h) this._svar.set(h, t); return { kort: r.kort, lang: t };
    } catch { return r; } finally { this._opptatt = false; }
  }

  // Gir et oppdrag som er kontrollert og prøvekjørt, eller kaster HjelpFeil med en norsk setning. framdrift(tekst, 0–1) underveis.
  async lagOppdrag(onske, framdrift, { signal } = {}) {
    if (!this.klar) throw new HjelpFeil('Claude er ikke tilgjengelig her.', 'borte'); const M = this.modul || await oppdragsmodul(); if (!M?.Runde || !M?.bygg) throw new HjelpFeil('Oppdragene er ikke lastet. Last siden på nytt.', 'modul'); const si = (t, k) => { if (typeof framdrift === 'function') try { framdrift(t, k); } catch { /* visningens sak */ } };
    const tur = [{ role: 'user', content: `${FORMAT()}\n\nTo gode eksempler:\n${EKSEMPLER.map(e => JSON.stringify(e)).join('\n')}\n\nLag ett nytt oppdrag, ikke en kopi av eksemplene. Spillerens ønske: «${ren(onske, 500) || 'Overrask meg'}»` }]; let feil = '';
    for (let i = 0; i < 3; i++) {
      si(i ? `Claude retter oppdraget (${i} av 2)` : 'Claude finner på et oppdrag', .05 + i * .32); let svar, raa; feil = '';
      try { svar = await this._spor(tur, { ms: this.frister.oppdrag, json: true, cache: false, modelTier: i ? 'complex' : 'default' }, signal); raa = JSON.stringify(svar) || 'null'; } catch (e) { if (e?.code !== 'invalid_json') throw feilAv(e); raa = String(e.text || '') || 'null'; feil = 'Svaret var ikke gyldig JSON.'; }
      if (!feil) { si('Prøvekjører oppdraget', .25 + i * .32); try { const o = vaskOppdrag(utvid(svar)); o.id = `egen-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`; o.kapittel = 'Laget av Claude'; feil = await sjekkOppdrag(o, M) || await provekjor(o, M, { signal }); if (!feil) { si('Klart', 1); return o; } } catch (e) { if (e instanceof HjelpFeil) throw e; feil = e instanceof KodeFeil ? e.message : 'Formene lar seg ikke bygge.'; } }
      tur.push({ role: 'assistant', content: raa.slice(0, 30000) }, { role: 'user', content: `Oppdraget ble prøvekjørt og virket ikke: ${feil}\nFinn ut hvorfor, rett det, og svar med hele JSON-objektet på nytt.` });
    }
    throw new HjelpFeil(`Claude fikk ikke til et oppdrag som virker denne gangen. ${feil} Prøv å beskrive det litt enklere.`, 'ugyldig');
  }

  // Claude tegner det du ber om. Svaret blir til former, og prøves i en verden for seg selv før det legges på bordet.
  async tegn(onske, { mat = 'akryl', bredde = 1.2, g = 9.81, t = .01, fra = null, ark = null } = {}, framdrift, { signal } = {}) {
    if (!this.klar) throw new HjelpFeil('Claude er ikke tilgjengelig her.', 'borte'); const { beskjed, tolk, prov } = await import('./ord.js'), si = s => { if (typeof framdrift === 'function') try { framdrift(s); } catch { /* visningens sak */ } }, tur = [{ role: 'user', content: beskjed(ren(onske, 160) || 'noe morsomt du finner på selv', mat, fra && JSON.stringify(fra).slice(0, 20000)) }]; let feil = '', best = null;
    for (let i = 0; i < 2; i++) {
      si(i ? 'Retter …' : 'Tegner …'); let svar, raa; feil = ''; try { svar = await this._spor(tur, { ms: this.frister.tegning || 120000, json: true, cache: false, modelTier: 'complex' }, signal); raa = JSON.stringify(svar) || 'null'; } catch (e) { if (e?.code !== 'invalid_json') throw feilAv(e); raa = String(e.text || '') || 'null'; feil = 'Svaret var ikke gyldig JSON.'; }
      if (!feil) try { const T = tolk(svar, bredde, mat, ark); T.navn = ren(T.navn, 40); T.svar = svar; best = T; feil = await prov(T, { bredde, g, t }); if (!feil) return T; } catch (e) { feil = e?.message || 'Formene lar seg ikke bygge.'; }
      tur.push({ role: 'assistant', content: raa.slice(0, 20000) }, { role: 'user', content: `Tegningen ble prøvd og virket ikke helt: ${feil}\nRett det, og svar med hele JSON-objektet på nytt.` });
    }
    if (best) return best; throw new HjelpFeil('Claude fikk ikke til den tegningen. Prøv å si det litt annerledes.', 'ugyldig');
  }

  // En oppgave limt inn som tekst → en bjelke eller et fagverk med de samme tallene. Kontrollen ligger i oppgavetekst.js
  async lesOppgave(tekst, { signal } = {}) {
    if (!this.klar) throw new HjelpFeil('Claude er ikke tilgjengelig her.', 'borte'); const { beskjed, kontroller } = await import('./oppgavetekst.js'), tur = [{ role: 'user', content: beskjed(tekst) }]; let feil = '';
    for (let i = 0; i < 2; i++) { let svar, raa; try { svar = await this._spor(tur, { ms: this.frister.tegning || 90000, json: true, cache: false }, signal); raa = JSON.stringify(svar) || 'null'; } catch (e) { if (e?.code !== 'invalid_json') throw feilAv(e); raa = String(e.text || '') || 'null'; svar = null; } if (svar?.type === 'annet') return kontroller(svar); try { return kontroller(svar); } catch (e) { feil = e.message; } tur.push({ role: 'assistant', content: raa.slice(0, 8000) }, { role: 'user', content: `Det gikk ikke: ${feil}\nRett det, og svar med hele JSON-objektet på nytt.` }); }
    throw new HjelpFeil(feil || 'Oppgaven ble ikke til å forstå.', 'ugyldig');
  }

  // Ett hint om gangen: først oppdragets egne, så ett om det du har bygget. Løsningen sendes aldri til Claude.
  async tips(o, w, { signal } = {}) {
    const n = this._hint.get(o.id) || 0, hint = o.hint || []; this._hint.set(o.id, n + 1); if (n < hint.length) return hint[n]; const r = hint.length && !w?.ting.some(t => t.type === 'del' && !t.laast) ? hint[n % hint.length] : tipsRegel(o, w, n - hint.length); if (!this.klar || this._opptatt) return r; this._opptatt = true;
    try {
      const D = w ? w.ting.filter(t => t.type === 'del' && !t.laast) : [], svar = await this._spor(`Du gir ett hint i et byggespill om krefter og materialer. Skriv én eller to korte setninger på norsk bokmål, i ren tekst. Pek på en idé eller et sted å se etter, men ikke fortell hva som skal bygges, ikke gi mål eller plassering, og ikke gjenta hintene som er gitt.\n\nOppdraget: ${ren(o.tekst, 400)}\nMål: ${JSON.stringify(o.mal)}\nGitt før: ${JSON.stringify(hint)}\nBygget så langt: ${JSON.stringify(D.slice(0, 12).map(t => ({ materiale: t.mat.id, kg: rund(t.kg, 2), brukt_av_styrken: prosent(t.bruk || 0) })))}${o.maksKg ? `\nStørste vekt: ${o.maksKg} kg` : ''}`, { ms: this.frister.svar, cache: false }, signal);
      const t = ren(svar?.text, 320); return t.length > 10 && t.length < 310 && !svar.truncated && !/[*#`{}]|https?:/.test(t) ? t : r;
    } catch { return r; } finally { this._opptatt = false; }
  }
}
