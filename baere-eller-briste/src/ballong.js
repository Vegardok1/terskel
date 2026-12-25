// Ballonger med helium. Løftet er tyngden av lufta ballongen skyver unna, minus helium og gummi.
// En ballong på 30 cm løfter omtrent 11 gram, akkurat som i virkeligheten.
const LUFT = 1.225, HE = .169, GUMMI = .0105 /* kg/m², en vanlig 30 cm ballong veier 3 g */, PRESS = 2600 /* Pa over lufta rundt */;
const vol = r => 4 / 3 * Math.PI * r ** 3;
export const ballongkg = r => vol(r) * HE + 4 * Math.PI * r * r * GUMMI;
export const loft = r => vol(r) * LUFT - ballongkg(r); // kg den kan holde oppe
export const smellkraft = r => PRESS * Math.PI * r * r; // N som skal til for å klemme den i stykker
export const FARGER = ['#e4382b', '#f0a81c', '#2f7fd6', '#2fa36b', '#e0578f', '#7a55c7'];
export const STR = [[.07, 'Liten', 'S'], [.11, 'Middels', 'M'], [.16, 'Stor', 'L']];

// Ballongen må dytte luft foran seg når den skal i gang, så den er tyngre å flytte enn den er å bære
export const treg = r => ballongkg(r) + .5 * LUFT * vol(r);
export function ballongsteg(w, h, pl) {
  const S = w.S; for (const t of w._bal) {
    const b = t.pb, v = b.getLinearVelocity(), vx = v.x / S, vy = v.y / S, f = Math.hypot(vx, vy), m = b.getMass(), D = w.vind && t._vind ? 0 : Math.min(.5 * LUFT * .47 * Math.PI * t.str ** 2 * f, .3 * m / h), g = w.g || 0;
    b.applyForceToCenter(new pl.Vec2(-D * vx * S, (vol(t.str) * LUFT * g - D * vy) * S), true); b.applyTorque(-b.getAngularVelocity() * b.getInertia() * 1.5, true);
  }
}
// Sprekker den? Hardt klem, eller noe spisst
export function smell(w, kon) {
  for (const t of w._bal || []) { let F = 0, stikk = false; for (const e of kon) if (e.slag === 'k' && (e.a === t || e.b === t)) { F += Math.hypot(e.fn, e.ft); const o = e.a === t ? e.b : e.a; if (!stikk && (o?.type === 'del' || o?.type === 'fast') && e.fn > .15 * loft(t.str) * (w.g || 9.81) && spiss(w, o, e.x, e.y)) stikk = true; } if (stikk || F > smellkraft(t.str)) { w.hendelser.push({ type: 'smell', x: t.x, y: t.y, r: t.str, farge: t.farge, stikk }); w._ut(t); } }
}
// Er det et skarpt hjørne akkurat der?
function spiss(w, o, x, y) {
  const p = w._lok(o, [x, y]), R = w.bredde * .006; for (const r of o.flate) for (let i = 0; i < r.length; i++) { const q = r[i]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > R) continue; const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], ux = a[0] - q[0], uy = a[1] - q[1], vx = b[0] - q[0], vy = b[1] - q[1], c = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1); if (c > .55 && ux * vy - uy * vx < 0) return true; } return false;
}
