// Tre tegninger på papir å prøve med, for den som ikke har tusj og ark ved siden av seg. De tegnes her, med litt skjelving på hånda og skygge på arket.
// Koordinater i et ark på 100 × 72, y nedover
export const ARK = [
  { id: 'bru', navn: 'Ei bru', b: 1.25, S: [[[12, 54], [88, 54]], [[12, 54], [22, 35], [40, 27], [60, 27], [78, 35], [88, 54]], [[22, 35], [31, 54], [40, 27], [50, 54], [60, 27], [69, 54], [78, 35]]] },
  { id: 'sjiraff', navn: 'En sjiraff', b: 1.9, S: [[[37, 63], [38.5, 42]], [[45, 63], [44, 43]], [[57, 63], [56, 43]], [[64, 63], [62, 41]], [[38, 43], [63, 42], [64, 33], [58, 33], [39, 35], [38, 43]], [[58, 33], [66, 14]], [[64, 33], [71, 15]], [[66, 14], [81, 16], [80, 11], [68, 8], [66, 14]], [[69, 8], [68, 3]], [[73, 9], [74, 4]], [[39, 36], [33, 46]]] },
  { id: 'stol', navn: 'En stol', b: 1.6, S: [[[34, 10], [36, 62]], [[62, 36], [64, 62]], [[35, 37], [63, 36]], [[35, 50], [63, 49]], [[35, 38], [62, 50]]] },
];
export function tegnArk(c, a) {
  const W = c.width, H = c.height, k = W / 100, x = c.getContext('2d'), g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f1eee6'); g.addColorStop(1, '#cfcabf'); x.fillStyle = g; x.fillRect(0, 0, W, H); let f = a.id.length * 7919 + 11; const R = () => (f = f * 16807 % 2147483647) / 2147483647 - .5;
  x.strokeStyle = '#25231f'; x.lineCap = x.lineJoin = 'round'; for (const s of a.S) { let p = s[0]; x.beginPath(); x.moveTo(p[0] * k, p[1] * k); for (let i = 1; i < s.length; i++) { const q = s[i], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3)); for (let j = 1; j <= n; j++) x.lineTo((p[0] + (q[0] - p[0]) * j / n + .35 * R()) * k, (p[1] + (q[1] - p[1]) * j / n + .35 * R()) * k); p = q; } x.lineWidth = (a.b + .25 * R()) * k; x.stroke(); } return c;
}
export const somBilde = a => new Promise(ok => { const c = document.createElement('canvas'); c.width = 900; c.height = 648; tegnArk(c, a).toBlob(ok, 'image/png'); });
