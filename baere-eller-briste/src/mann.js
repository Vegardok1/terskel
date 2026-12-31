// Sprellemannen: en liten trefigur med ledd i nakken, skuldrene og hoftene, og en måler i brystet.
// Måten han lander på, sier hvor hardt noe stopper: 1 g er å stå stille, og en krasj er fort 30.
import * as G from './geom.js';

const stav = (a, b, w) => G.stroke([a, b], w, .002)[0], slaa = (a, ...r) => G.union(a, r, .001)[0], speil = f => f.map(r => r.map(([x, y]) => [-x, y]).reverse());
const LUE = [[[-.088, .955], [.088, .955], [.03, 1.13], [.012, 1.165], [-.012, 1.165], [-.03, 1.13]]], STOVEL = [[[.028, 0], [.135, 0], [.15, .02], [.142, .045], [.112, .062], [.112, .13], [.028, .13]]];
const arm = stav([.112, .752], [.246, .535], .068), bein = slaa(stav([.07, .47], [.07, .1], .084), STOVEL);
// Alt er tegnet én meter høyt (uten lua), med føttene i null
const DELER = [['mann-arm', arm], ['mann-arm', speil(arm)], ['mann-bein', bein], ['mann-bein', speil(bein)], ['mann', [[[-.098, .44], [.098, .44], [.112, .5], [.104, .6], [.132, .74], [.128, .79], [.1, .812], [-.1, .812], [-.128, .79], [-.132, .74], [-.104, .6], [-.112, .5]]]], ['mann-hode', slaa(G.circle(0, .9, .1, 40), LUE)]].map(([merke, f]) => ({ merke, f, c: G.centroid(f), a: G.area(f) }));
export const BRYST = DELER.find(d => d.merke === 'mann');
const LEDD = [[0, 4, .112, .752], [1, 4, -.112, .752], [2, 4, .07, .47], [3, 4, -.07, .47], [5, 4, 0, .808]];
export const ermann = t => typeof t?.merke === 'string' && t.merke.startsWith('mann');
export const FARGE = { mann: '#c4311f', 'mann-arm': '#c4311f', 'mann-bein': '#2d5488', 'mann-hode': '#eec48f' };
// Så høy er han på et bord som er bredde meter: aldri større enn et ekte menneske
export const hoyde = bredde => Math.min(1.75, bredde * .19);
export const omriss = (x, y, h) => DELER.map(d => G.translate(G.scale(d.f, h), x, y));
export const mann = (x, y, h) => ({ deler: DELER.map(d => ({ type: 'del', flate: G.translate(G.scale(d.f, h), x, y), mat: 'leke', uknuselig: 1, merke: d.merke })), ledd: LEDD.map(([a, b, u, v]) => ({ a, b, x: x + u * h, y: y + v * h })) });

// Det høyeste som ligger under punktet
export const gulv = (w, x, y) => { let m = -1e9; for (const t of w.ting) if (t.flate && t.type !== 'presse') for (const r of w.verdensflate(t)) r.forEach(([a, b], i) => { const [c, d] = r[(i + 1) % r.length]; if ((a - x) * (c - x) <= 0 && a !== c) { const q = b + (d - b) * (x - a) / (c - a); if (q <= y && q > m) m = q; } }); return m; };
export const merk = (t, d) => { if (t) { t.merke = d.merke; t.uknuselig = 1; } return t; };

// Målingen: hvor brått brystet ble stoppet, over en sekstidel. Gir en liste over støt som er ferdige
export function maal(w) {
  const ut = []; for (const t of w.ting) if (t.merke === 'mann' && t.dyn) {
    const v = t.pb.getLinearVelocity(), u = [v.x / w.S, v.y / w.S], M = t._maaler ||= { v: u, t: w.tid, topp: 0, naa: 1, sist: -1, storst: 0 }, dt = w.tid - M.t; if (dt < 0) { t._maaler = null; continue; } if (dt < 1 / 61) continue;
    M.naa = Math.hypot(u[0] - M.v[0], u[1] - M.v[1] + w.g * dt) / dt / 9.81; M.v = u; M.t = w.tid; if (M.naa > 4 && M.naa > M.topp) { M.topp = M.naa; M.da = w.tid; } if (M.topp && w.tid - M.da > .1) { ut.push({ t, g: M.topp }); if (M.topp > M.storst) M.storst = M.topp; M.sist = M.da; M.sg = M.topp; M.topp = 0; }
  }
  return ut;
}

// ---------- ansiktet, lua, knappene og støvlene ----------
// sk: fra bordet til skjermen. k: piksler per meter. bygger: han står og venter
export function tegn(x, w, sk, k, bygger, mine = null, lue = null) { // mine: ansiktet i en film. lue: tegner en annen lue enn den røde
  for (const t of w.ting) if (ermann(t)) {
    const d = DELER.find(q => q.merke === t.merke), h = Math.sqrt(t.areal / d.a), v = t.vis, [X, Y] = sk(t.x + (v?.x || 0), t.y + (v?.y || 0)), a = t.a + (v?.a || 0), s = h * k; if (s < 14) continue; x.save(); x.translate(X, Y); x.rotate(-a); x.scale(s, -s);
    const hoyre = !(t.flate[0].reduce((m, p) => Math.max(m, p[0]), -9) < -t.flate[0].reduce((m, p) => Math.min(m, p[0]), 9)), D = t.merke === 'mann-bein' && !hoyre ? { c: [-d.c[0], d.c[1]] } : d; x.translate(-D.c[0], -D.c[1]); const vei = f => { x.beginPath(); for (const r of f) { r.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); } }, prikk = (u, y, r, f) => { x.beginPath(); x.arc(u, y, r, 0, 7); x.fillStyle = f; x.fill(); };
    if (t.merke === 'mann-bein') { vei(hoyre ? STOVEL : speil(STOVEL)); x.fillStyle = '#20180f'; x.fill(); }
    else if (t.merke === 'mann') { x.fillStyle = '#e9b949'; x.fillRect(-.1085, .5, .217, .03); for (const y of [.58, .65, .72]) prikk(0, y, .013, '#e9b949'); }
    else if (t.merke === 'mann-hode') {
      if (lue) lue(x); else { vei(LUE); x.fillStyle = '#c4311f'; x.fill(); prikk(0, 1.15, .034, 'rgba(60,40,20,.35)'); prikk(0, 1.15, .028, '#f6f1e6'); x.strokeStyle = '#f6f1e6'; x.lineWidth = .026; x.lineCap = 'round'; x.beginPath(); x.moveTo(-.084, .957); x.lineTo(.084, .957); x.stroke(); }
      const b = w.ting.find(q => q.merke === 'mann' && Math.hypot(q.x - t.x, q.y - t.y) < h * .6), M = b?._maaler, siden = M ? w.tid - M.sist : 9, V = t.pb.getLinearVelocity(), fart = Math.hypot(V.x, V.y) / w.S, svimmel = mine ? mine === 'svimmel' : !bygger && siden < 2.2 && M.sg > 12, redd = mine ? mine === 'redd' : !bygger && !svimmel && fart > 1.1 * Math.sqrt(h * 9.81 * .5);
      x.strokeStyle = x.fillStyle = '#2a1c10'; x.lineWidth = .011; for (const u of [-.036, .036]) if (svimmel) { x.beginPath(); x.moveTo(u - .015, .898); x.lineTo(u + .015, .928); x.moveTo(u + .015, .898); x.lineTo(u - .015, .928); x.stroke(); } else if (redd) { prikk(u, .914, .02, '#fffaf0'); prikk(u, .914, .009, '#2a1c10'); } else { const blunk = !bygger && (w.tid * .41 + t.id * .37) % 1 < .035; if (blunk) { x.beginPath(); x.moveTo(u - .012, .912); x.lineTo(u + .012, .912); x.stroke(); } else prikk(u, .912, .0125, '#2a1c10'); }
      for (const u of [-.062, .062]) prikk(u, .879, .017, 'rgba(214,82,58,.42)'); x.strokeStyle = '#2a1c10'; x.beginPath(); if (redd) { x.ellipse(0, .855, .015, .02, 0, 0, 7); x.fillStyle = '#5a2015'; x.fill(); } else if (svimmel) { x.moveTo(-.03, .853); x.quadraticCurveTo(-.015, .869, 0, .855); x.quadraticCurveTo(.015, .841, .03, .857); x.stroke(); } else { x.arc(0, .888, .036, Math.PI * 1.18, Math.PI * 1.82); x.stroke(); }
    }
    x.restore();
  }
}

// ---------- krasjtesten ----------
// En vogn av tre ruller ned en bakke og rett i en vegg. Alt foran på vogna er opp til deg. Brukes både på benken og som oppdrag
export function krasjscene() {
  const boks = (x0, y0, x1, y1) => G.rect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0), ting = [], ledd = [];
  // bakken er bratt øverst og flater ut mot veggen
  const Y = x => { const d = Math.max(0, .25 - x); return .36 * (Math.hypot(d, .28) - .28); }, P = [[-1.3, -.08], [1.3, -.08], [1.3, .5], [1.2, .5], [1.2, 0]]; for (let i = 0; i <= 40; i++) { const x = .25 - 1.55 * i / 40; P.push([x, Y(x)]); } ting.push({ type: 'fast', flate: [P] });
  // alt på vogna tegnes flatt rundt navet på bakhjulet, og legges på skrå
  const r = .05, xa = -1.02, xb = xa + .2, v = Math.atan2(Y(xb) - Y(xa), xb - xa), c = Math.cos(v), q = Math.sin(v), O = [xa - q * (r + .0004), Y(xa) + c * (r + .0004)], R = (x, y) => [O[0] + x * c - y * q, O[1] + x * q + y * c], skraa = f => f.map(g => g.map(([x, y]) => R(x, y)));
  ting.push({ type: 'del', mat: 'gran', merke: 'vogn', navn: 'Vogna', flate: skraa(slaa(boks(-.06, .012, .27, .04), boks(-.06, .03, -.032, .24), boks(.242, .03, .27, .085), boks(-.015, -.018, .015, .02), boks(.195, -.018, .225, .02))) });
  for (const x of [0, .21]) { ting.push({ type: 'del', mat: 'gran', navn: 'Hjulet', flate: skraa(G.circle(x, 0, r, 36)) }); const [a, b] = R(x, 0); ledd.push({ type: 'bolt', x: a, y: b }); }
  const m = mann(.105, .0404, .3); for (const d of m.deler) { const k = G.centroid(d.flate), [X, Z] = R(...k); ting.push({ ...d, navn: 'Sprellemannen', lokal: 1, x: X, y: Z, a: v, flate: G.translate(d.flate, -k[0], -k[1]) }); } for (const l of m.ledd) { const [a, b] = R(l.x, l.y); ledd.push({ type: 'bolt', lite: 1, x: a, y: b }); }
  return { bredde: 2.6, g: 9.81, t: .02, mat: 'gran', ting, ledd };
}
export function krasj(World) { const s = krasjscene(), w = new World({ bredde: s.bredde, t: s.t, mat: s.mat }); for (const o of s.ting) { const t = w.add(o); if (o.type === 'fast') t.laast = 1; if (o.merke) t.merke = o.merke; if (o.uknuselig) t.uknuselig = 1; } for (const l of s.ledd) w.join(l); return w; }
// Ferdige deler til vogna, tegnet flatt med navet på bakhjulet i null og forhjulet i (.21, 0)
export const FANGERE = {
  isopor: { navn: 'Isopor', plass: 'foran', deler: [{ mat: 'isopor', f: G.rect(.3375, .08, .185, .1) }], ledd: [[0, .257, .045], [0, .257, .072]] },
  fjaer: { navn: 'Fjær', plass: 'foran', deler: [{ mat: 'gran', f: G.rect(.3975, .075, .015, .11) }], fjaerer: [[.262, .04, .396, .035], [.262, .075, .396, .115], [.262, .04, .396, .115], [.262, .075, .396, .035]], k: 60 },
  belte: { navn: 'Belte', plass: 'belte', tau: [[-.046, .235, 0, .72], [-.03, .045, 0, .5]] },
};
