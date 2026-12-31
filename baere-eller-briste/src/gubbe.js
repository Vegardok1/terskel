// Sprellemannen på egne bein. Han går av seg selv, opp og ned bakker, over små kanter, og stopper når noe er i veien.
// Kroppen i fysikken er en kapsel som ikke kan velte. Beina, armene og ansiktet tegnes utenpå. Faller han for langt, blir han en ekte sprellemann med ledd (mann.js).
import * as G from './geom.js';
import { FARGE } from './mann.js';

const klem = (v, a, b) => (v < a ? a : v > b ? b : v);
export const BRATT = 48 * Math.PI / 180; // brattere enn dette sklir han
// h: høyden hans. Bunnen er rund, så han kommer over kanten av en strek
export const kapsel = h => { const r = .15 * h, a = [], n = 14; for (let i = 0; i <= n; i++) { const v = Math.PI + Math.PI * i / n; a.push([r * Math.cos(v), -h / 2 + r + r * Math.sin(v)]); } for (let i = 0; i <= n; i++) { const v = Math.PI * i / n; a.push([r * Math.cos(v), h / 2 - r + r * Math.sin(v)]); } return [a]; };

// Ser foran føttene én gang per bilde: ligger det en lav kant der, løfter han foten over den i stedet for å dytte den foran seg
export function kikk(w, t) {
  const h = t.str, fot = t.y - h / 2, D = [.03, .1, .17, .24], Y = D.map(() => null), over = t.steg !== null && t.steg !== undefined ? -.03 : .028; t.steg = null; // har han begynt å løfte foten, løfter han den helt over
  for (const o of w.ting) { if (o === t || o.heis || !o.flate || (o.type !== 'del' && o.type !== 'fast') || Math.abs(o.x - t.x) > (o.bbox || 1e9) + h) continue; const f = w.verdensflate(o); for (let k = 0; k < 4; k++) { const x = t.x + t.dir * D[k] * h, K = []; for (const R of f) for (let i = 0, n = R.length, p = R[n - 1]; i < n; p = R[i++]) { const q = R[i]; if ((p[0] <= x) !== (q[0] <= x)) K.push(p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])); } K.sort((a, b) => a - b); for (let i = 1; i < K.length; i += 2) if (K[i] < fot + .27 * h && K[i] > fot - .4 * h && (Y[k] === null || K[i] > Y[k])) Y[k] = K[i]; } } // bare oversider teller: undersiden av noe er ikke et trinn
  if (Y[0] !== null && Y[3] !== null) { const st = (Y[3] - Y[0]) / (D[3] - D[0]) / h; if (st < 1.05 && Math.abs(Y[3] - Y[0]) > .045 * h && Y[0] - st * D[0] * h < fot + .006 * h && Y[0] > fot - .045 * h && [1, 2].every(k => Y[k] !== null && Math.abs(Y[k] - Y[0] - st * (D[k] - D[0]) * h) < .013 * h)) return; } // en jevn bakke går han bare opp
  for (let k = 0; k < 4; k++) if (Y[k] !== null) { const n = Y[k] - Math.max(0, D[k] - .17) * 1.3 * h; /* langt fram haster det ikke */ if (Y[k] > fot + over * h && (over < 0 || n > fot + .004 * h) && (t.steg === null || n > t.steg)) t.steg = n; }
  if (over < 0 && t.steg !== null && Y[0] !== null && Y[0] > t.steg - .012 * h) t.steg = null; // nå har han noe under foten
}
// Skal han over det foten treffer? Da dytter han det ikke. fra: 1 når han er den første av de to
export function over(w, t, c, fra) {
  const m = c.getWorldManifold(null); if (!m) return false; const ny = -m.normal.y * fra, n = c.getManifold().pointCount; let y = 1e9; for (let i = 0; i < n; i++) y = Math.min(y, m.points[i].y / w.S); const o = y - (t.y - t.str / 2); const p = fra > 0 ? c.getFixtureB().t : c.getFixtureA().t; if (p?.fritt && ny < .5) return true; /* biter av noe som røk, sperrer ikke veien */ return o < .28 * t.str && (ny < .62 || (t.steg !== null && t.steg !== undefined));
}
// Ett lite steg i fysikken. w er verdenen, t er han, d er tida
export function gaa(w, t, d) {
  const S = w.S, b = t.pb, h = t.str, p = b.getPosition(), v = b.getLinearVelocity(), tak = 1.7 * t.fart * S; if (Math.abs(v.x) > tak || v.y > tak * 1.2) { v.x = klem(v.x, -tak, tak); v.y = Math.min(v.y, tak * 1.2); b.setLinearVelocity(v); } /* ingenting skal kunne slenge ham av gårde */ let beste = null, vegg = null; b.setAwake(true);
  for (let e = b.getContactList(); e; e = e.next) { const c = e.contact; if (!c.isTouching() || !c.isEnabled()) continue; const m = c.getWorldManifold(null); if (!m) continue; const A = c.getFixtureA().getBody() === b, nx = A ? -m.normal.x : m.normal.x, ny = A ? -m.normal.y : m.normal.y, q = m.points[0], o = e.other; if (ny > .5 && (!beste || ny > beste.ny)) beste = { nx, ny, o, q }; else if (ny <= .5 && ny > -.4 && nx * t.dir < -.5) { const hoyt = (q.y - p.y) / S + h / 2; if (!vegg || hoyt > vegg.hoyt) vegg = { hoyt, o, nx, ny }; } }
  t.paa = beste?.o?.t || null; const y = p.y / S;
  const loft = !t.vent && t.steg !== null && t.steg !== undefined && !(vegg && vegg.hoyt > .3 * h) && (beste || t.iluft < .3) ? t.steg + .016 * h - (y - h / 2) : null; if (loft !== null) { /* en lav kant: han løfter foten over den, i stedet for å dytte den foran seg */ const vy = klem(loft / .04, -.2 * t.fart, 1.6 * t.fart) * S; b.setLinearVelocity({ x: t.fart * .8 * S * t.dir, y: vy }); t.iluft = 0; t.topp = y; t.staar = 0; t.gaatt = (t.gaatt || 0) + t.fart * .8 * d; return; }
  if (beste) {
    if (t.iluft > .12) { const fall = t.topp - y; t.landet = { fall, tid: w.tid }; if (fall > 1.55 * h) t.au = true; } t.iluft = 0; t.topp = y;
    const u = beste.o.getLinearVelocityFromWorldPoint(beste.q), tx = beste.ny * t.dir, ty = -beste.nx * t.dir, vinkel = Math.acos(klem(beste.ny, -1, 1)), motb = ty > 0, kan = !motb || vinkel < BRATT, blokk = vegg && vegg.hoyt > .22 * h, mal = t.vent || blokk ? 0 : t.fart * (motb ? 1 - .35 * vinkel : 1) * S, vt = (v.x - u.x) * tx + (v.y - u.y) * ty;
    if (kan) { const dv = klem(mal - vt, -14 * S * h * d * 8, 14 * S * h * d * 8); b.setLinearVelocity({ x: v.x + dv * tx, y: v.y + dv * ty }); }
    t.helling = Math.atan2(ty * t.dir, tx * t.dir); t.staar = blokk || !kan ? (t.staar || 0) + d : 0; if (!t.vent && !blokk) t.gaatt = (t.gaatt || 0) + Math.max(0, vt / S) * d;
  } else { t.iluft = (t.iluft || 0) + d; t.topp = Math.max(t.topp ?? y, y); if (t.iluft > .05 && !vegg) { const m = t.fart * .75 * S * t.dir; if (Math.abs(v.x) < Math.abs(m)) b.setLinearVelocity({ x: v.x + klem(m - v.x, -4 * S * h * d, 4 * S * h * d), y: v.y }); } }
}

// ---------- slik ser han ut ----------
const TRE = { mann: FARGE.mann, bein: FARGE['mann-bein'], hud: FARGE['mann-hode'] };
// (X, Y) er midt mellom føttene på skjermen, s er høyden i piksler. o: gang (hvor langt han har gått, i egne høyder), luft, redd, glad, dir, helling, t
export function tegn(x, X, Y, s, o = {}) {
  const f = (o.gang || 0) * 5.2, gaar = o.gaar ?? 1, sv = Math.sin(f) * gaar, opp = Math.abs(Math.cos(f)) * .035 * gaar, luft = o.luft || 0, t = o.t || 0, vift = luft ? Math.sin(t * 26) * .5 : 0; x.save(); x.translate(X, Y); x.scale(s * (o.dir || 1), -s); x.translate(0, opp); x.rotate(-.05 * sv - .06 * gaar + (o.lene || 0)); x.lineCap = 'round'; x.lineJoin = 'round';
  const vei = P => { x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); }, stav = (a, b, w, c) => { x.strokeStyle = 'rgb(10 8 8 / .55)'; x.lineWidth = w + .022; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); x.strokeStyle = c; x.lineWidth = w; x.stroke(); }, prikk = (a, b, r, c) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = c; x.fill(); }, ledd = (p, v, l) => [p[0] + l * Math.sin(v), p[1] - l * Math.cos(v)];
  const bein = (side, v) => { const a = [side * .06, .47], b = ledd(a, v, .4), k = [b[0], b[1]]; stav(a, k, .088, TRE.bein); x.save(); x.translate(k[0], k[1]); x.rotate(v * .6); vei([[-.05, .03], [.05, .03], [.05, -.03], [.1, -.045], [.105, -.075], [-.055, -.075]]); x.fillStyle = '#20180f'; x.fill(); x.restore(); }, arm = (side, v) => { const a = [side * .112, .745], b = ledd(a, v, .25); stav(a, b, .066, side < 0 ? '#a82a1a' : TRE.mann); prikk(b[0], b[1], .036, TRE.hud); };
  const bv = luft ? .35 + vift * .5 : .55 * sv, av = luft ? 2.5 + vift : .5 * sv; bein(-1, luft ? -bv : -bv); arm(-1, luft ? -av : av + (o.glad ? -2.4 : 0)); bein(1, bv);
  vei([[-.11, .44], [.11, .44], [.122, .5], [.108, .6], [.136, .74], [.13, .79], [.1, .815], [-.1, .815], [-.13, .79], [-.136, .74], [-.108, .6], [-.122, .5]]); x.strokeStyle = 'rgb(10 8 8 / .55)'; x.lineWidth = .022; x.stroke(); x.fillStyle = TRE.mann; x.fill(); x.fillStyle = 'rgb(255 255 255 / .12)'; x.fillRect(-.1, .5, .05, .3); x.fillStyle = '#e9b949'; x.fillRect(-.113, .5, .226, .03); for (const y of [.58, .65, .72]) prikk(.015, y, .013, '#e9b949'); arm(1, luft ? av : -av + (o.glad ? 2.4 : 0));
  x.save(); x.translate(0, .9); x.rotate(.04 * sv + (o.ser || 0)); x.translate(0, -.9); prikk(0, .9, .111, 'rgb(10 8 8 / .55)'); prikk(0, .9, .1, TRE.hud); hatt(x, o.lue, sv);
  const m = '#2a1c10', blunk = !o.redd && (t * .41) % 1 < .035; for (const u of [-.018, .054]) if (o.redd) { prikk(u, .914, .021, '#fffaf0'); prikk(u + .004, .912, .0095, m); } else if (blunk) { x.strokeStyle = m; x.lineWidth = .011; x.beginPath(); x.moveTo(u - .012, .912); x.lineTo(u + .012, .912); x.stroke(); } else prikk(u, .912, .0135, m); prikk(-.045, .876, .016, 'rgb(214 82 58 / .4)'); prikk(.078, .878, .014, 'rgb(214 82 58 / .4)'); x.strokeStyle = m; x.lineWidth = .012; x.beginPath(); if (o.redd) { x.ellipse(.02, .855, .015, .021, 0, 0, 7); x.fillStyle = '#5a2015'; x.fill(); } else { x.arc(.02, .888, .036, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); } x.restore(); x.restore();
}

// ---------- luene ----------
// Han får en ny når han har kommet så langt som det står. Midten av hodet er (0, .9), og det er .1 i radius
export const LUER = [['rod', 'Nisselua', 0], ['topp', 'Toppluen', 30], ['gevir', 'Geviret', 60], ['floss', 'Flosshatten', 100], ['krone', 'Krona', 150], ['hjelm', 'Romhjelmen', 220]];
// Nyttårsaften og første nyttårsdag har han en til
export const nyttaar = (d = new Date()) => (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1);
export const FEST = ['fest', 'Festhatten', 0];
export function hatt(x, id = 'rod', sv = 0) {
  const vei = P => { x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); }, prikk = (a, b, r, c) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = c; x.fill(); }, strek = (P, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); }; x.lineCap = x.lineJoin = 'round';
  if (id === 'fest') { x.save(); x.translate(0, .965); x.rotate(-.1 - .05 * sv); vei([[-.085, 0], [.085, 0], [0, .24]]); x.fillStyle = '#7a49c4'; x.fill(); strek([[-.062, .065], [.038, .125]], .022, '#ffd24a'); strek([[-.03, .15], [.016, .185]], .018, '#ffd24a'); strek([[-.035, .012], [.066, .055]], .02, '#35c4a4'); prikk(0, .245, .032, '#ffe48a'); prikk(.012, .252, .012, '#fff7d8'); strek([[-.085, 0], [.085, 0]], .02, '#ffd24a'); x.restore(); }
  else if (id === 'topp') { x.beginPath(); x.arc(0, .945, .1, 0, Math.PI); x.closePath(); x.fillStyle = '#2f6fd0'; x.fill(); for (const a of [-.05, 0, .05]) strek([[a, .95], [a * .5, 1.035]], .012, '#5b96ea'); strek([[-.088, .95], [.088, .95]], .04, '#f2c94c'); prikk(-.01 - .012 * sv, 1.075, .042, '#f6f1e6'); }
  else if (id === 'gevir') { for (const d of [-1, 1]) { strek([[d * .045, .985], [d * .085, 1.07], [d * .075, 1.16], [d * .1, 1.24]], .026, '#8a5a30'); strek([[d * .082, 1.09], [d * .15, 1.13], [d * .165, 1.18]], .022, '#8a5a30'); strek([[d * .078, 1.16], [d * .03, 1.2]], .02, '#8a5a30'); vei([[d * .085, .965], [d * .17, 1.0], [d * .1, .925]]); x.fillStyle = '#a87443'; x.fill(); } strek([[-.09, .96], [-.05, .99], [.05, .99], [.09, .96]], .026, '#a87443'); prikk(.098, .89, .03, '#e0352b'); prikk(.105, .898, .009, '#ffd0c8'); }
  else if (id === 'floss') { x.save(); x.translate(0, .965); x.rotate(-.06 - .03 * sv); vei([[-.07, 0], [-.082, .2], [.082, .2], [.07, 0]]); x.fillStyle = '#191a22'; x.fill(); vei([[-.071, .012], [-.074, .055], [.074, .055], [.071, .012]]); x.fillStyle = '#c4311f'; x.fill(); strek([[-.13, .004], [.13, .004]], .024, '#191a22'); strek([[-.055, .07], [-.063, .18]], .014, 'rgb(255 255 255 / .28)'); x.restore(); }
  else if (id === 'krone') { vei([[-.085, .955], [-.105, 1.075], [-.052, 1.02], [0, 1.1], [.052, 1.02], [.105, 1.075], [.085, .955]]); x.fillStyle = '#f0bd3a'; x.fill(); strek([[-.084, .96], [.084, .96]], .03, '#c98f1c'); prikk(-.105, 1.08, .014, '#fff3c4'); prikk(0, 1.105, .016, '#fff3c4'); prikk(.105, 1.08, .014, '#fff3c4'); prikk(0, .985, .017, '#d8304a'); prikk(-.05, .982, .012, '#3a8fe0'); prikk(.05, .982, .012, '#3a8fe0'); }
  else if (id === 'hjelm') { prikk(0, .92, .158, 'rgb(176 222 255 / .26)'); x.strokeStyle = 'rgb(236 248 255 / .9)'; x.lineWidth = .016; x.beginPath(); x.arc(0, .92, .158, 0, 7); x.stroke(); x.strokeStyle = 'rgb(255 255 255 / .85)'; x.lineWidth = .02; x.beginPath(); x.arc(0, .92, .122, 1.9, 2.7); x.stroke(); strek([[-.1, .79], [.1, .79]], .04, '#dfe6ee'); strek([[.07, 1.06], [.11, 1.16]], .012, '#dfe6ee'); prikk(.112, 1.17, .02, '#ff6a4a'); }
  else { vei([[-.09, .955], [.09, .955], [.03, 1.13], [-.05 - .04 * sv, 1.16], [-.03, 1.12]]); x.fillStyle = TRE.mann; x.fill(); prikk(-.05 - .04 * sv, 1.155, .028, '#f6f1e6'); strek([[-.086, .957], [.086, .957]], .028, '#f6f1e6'); }
}
