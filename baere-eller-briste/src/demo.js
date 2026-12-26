// Små tegninger som viser hva hvert verktøy gjør: grått er det som var der, den stiplede er fingeren din, og resten er det du får.
// f: det som var der fra før · d: draget (en strek) · t: trykk [x, y] · r: det du får · v: det som forsvinner
const N = 'http://www.w3.org/2000/svg', golv = 'M10 78H190v6H10z';
const hjul = (x, y, r, n = 10) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, q = 6.2832 / n; for (const [s, k] of [[0, .82], [.18, 1.08], [.5, 1.08], [.68, .82]]) d += `${d ? 'L' : 'M'}${(x + r * k * Math.cos(a + s * q)).toFixed(1)} ${(y + r * k * Math.sin(a + s * q)).toFixed(1)}`; } return d + 'z'; };
const rund = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
export const DEMO = {
  strek: { d: 'M35 62L165 28', r: 'M32 56L163 22L168 34L37 68z' },
  frihand: { d: 'M30 55C50 10 75 85 100 45S150 20 170 50', r: 'M27 50C48 5 76 78 98 40S152 12 175 48L166 54C148 30 122 34 105 52S52 30 35 60z' },
  bue: { d: 'M35 74C45 22 90 14 105 18S160 40 166 73', r: 'M30 76A70 62 0 0 1 170 76H158A58 50 0 0 0 42 76z' },
  boks: { d: 'M50 22L150 70', r: 'M50 22H150V70H50z' },
  sirkel: { d: 'M100 46L134 46', r: rund(100, 46, 34) },
  form: { t: [[45, 68], [70, 20], [130, 26], [158, 66]], r: 'M45 68L70 20L130 26L158 66z' },
  fagverk: { d: 'M28 26L172 66', r: 'M28 26H172M28 66H172M28 66L52 26L76 66L100 26L124 66L148 26L172 66M28 26V66M172 26V66', strek: 1 },
  baand: { f: 'M22 20h8v58h-8zM170 20h8v58h-8z', d: 'M26 24C60 62 140 62 174 24', r: 'M26 24C60 62 140 62 174 24', strek: 1 },
  stable: { d: 'M50 74L150 18', r: 'M50 60h32v14H50zM84 60h32v14H84zM118 60h32v14h-32zM50 44h15v14H50zM67 44h32v14H67zM101 44h32v14h-32zM135 44h15v14h-15zM50 28h32v14H50zM84 28h32v14H84zM118 28h32v14h-32z' },
  gjenta: { f: 'M26 40h18v34H26z', d: 'M35 57L165 57', r: 'M56 40h18v34H56zM86 40h18v34H86zM116 40h18v34h-18zM146 40h18v34h-18z' },
  tannhjul: { f: hjul(66, 46, 28), t: [[124, 46]], r: hjul(123, 46, 27) },
  skriv: { t: [[40, 68]], r: 'M56 24v44M56 46h26M82 24v44M102 24v44M102 24h24M102 46h18M102 68h24M148 24v44', strek: 1 },
  visk: { f: 'M20 38h160v18H20z', d: 'M88 20C104 34 90 58 106 74', v: 'M84 36h26v22H84z' },
  snitt: { f: 'M20 38h160v18H20z', d: 'M118 18L84 76', v: 'M107 36L95 58' , strekv: 1 },
  hull: { f: 'M50 18h100v56H50z', d: 'M100 46L118 46', v: rund(100, 46, 18) },
  rund: { f: 'M50 20H150V74H50z', t: [[150, 20]], v: 'M126 20H152V44A24 24 0 0 0 126 20z' },
  monster: { f: 'M36 20h128v54H36z', t: [[100, 47]], v: [[60, 34], [87, 34], [114, 34], [141, 34], [73, 58], [100, 58], [127, 58]].map(p => rund(...p, 9)).join('') },
  bolt: { f: 'M30 40h80v13H30z', f2: 'M96 40h13v40H96z', t: [[102, 46]], r: rund(102, 46, 6), sving: [102, 46] },
  motor: { f: 'M60 40h80v12H60z', t: [[100, 46]], r: rund(100, 46, 7), snurr: [100, 46] },
  feste: { f: 'M30 40h80v13H30zM96 40h13v38H96z', t: [[102, 46]], r: 'M96 40l12 12M108 40l-12 12', strek: 1 },
  tau: { f: golv + 'M22 14h156v6H22z' + rund(140, 58, 12), d: 'M60 20L140 48', r: 'M60 20L140 48', strek: 1 },
  fjaer: { f: 'M40 14h120v6H40zM80 62h40v14H80z', d: 'M100 20L100 62', r: 'M100 20l-8 4 16 6-16 6 16 6-16 6 16 6-8 4v4', strek: 1 },
  magnet: { f: 'M30 58h140v18H30z', t: [[70, 67], [130, 67]], r: rund(70, 67, 8) + rund(130, 67, 8), felt: 1 },
  lodd: { f: 'M20 60h160v8H20zM30 68h8v14h-8zM162 68h8v14h-8z', t: [[100, 60]], r: 'M84 60V40q0-6 6-6h3q-5-12 7-12t7 12h3q6 0 6 6v20z' },
  kule: { f: golv, t: [[100, 62]], r: rund(100, 62, 16) },
  ballong: { f: 'M70 62h60v14H70z', t: [[100, 62]], r: rund(100, 24, 18) + 'M99.300 42h1.400v20h-1.400z' },
  klokke: { f: 'M80 10h40v5H80zM97 14h6v10h-6z' + rund(40, 74, 7), d: 'M46 68Q64 30 82 52', r: 'M80 60l5-5 8-24q7-7 14 0l8 24 5 5z' },
  mann: { f: golv, t: [[100, 60]], r: 'M100 12l9 16H91z' + rund(100, 34, 9) + 'M88 45h24l4 6 12 8-4 5-13-8v8l3 14h-12l-2-10-2 10H86l3-14v-8l-13 8-4-5 12-8z' },
  egg: { f: golv, t: [[100, 60]], r: 'M100 38c-9 0-16 14-16 24 0 9 7 16 16 16s16-7 16-16c0-10-7-24-16-24z' },
  presse: { f: 'M40 60h120v18H40z', d: 'M100 14L100 58', r: 'M92 20h16v22h10L100 58 82 42h10z' },
  bil: { f: 'M10 66h180v8H10z', t: [[60, 58]], r: 'M34 34h44v22H34zM80 40h14l10 10v6H80z' + rund(48, 60, 6) + rund(92, 60, 6), kjor: 1 },
  foler: { f: 'M20 40h160v16H20z', t: [[104, 48]], r: 'M104 30v36M86 48h36' + rund(104, 48, 9), strek: 1, tekst: ['12,4 MPa', 122, 28] },
  maalsnitt: { f: 'M20 34h160v26H20z', d: 'M100 24L100 70', r: 'M100 24V70M100 34L132 34L68 60L100 60', strek: 1 },
  diagram: { f: 'M20 28h160v9H20z', t: [[100, 32]], r: 'M22 44Q100 104 178 44z' },
  penn: { f: hjul(62, 48, 26), t: [[88, 48]], r: 'M88 48C100 10 118 86 132 48S160 14 176 48', strek: 1 },
  bank: { f: 'M20 46h160v14H20z', t: [[128, 46]], r: 'M108 34a28 28 0 0 1 40 0M100 26a40 40 0 0 1 56 0', strek: 1, tekst: ['A4', 60, 34] },
};
const el = (n, a, ...b) => { const e = document.createElementNS(N, n); for (const k in a) if (a[k] !== undefined) e.setAttribute(k, a[k]); e.append(...b); return e; };
export function demo(v) {
  const D = DEMO[v]; if (!D) return null; const G = [], P = (d, c, x = {}) => d && G.push(el('path', { d, class: c, ...x }));
  P(D.f, 'f'); if (D.f2) P(D.f2, 'f' + (D.sving ? ' sving' : ''), D.sving && { style: `transform-origin:${D.sving[0]}px ${D.sving[1]}px` }); if (D.snurr) G[0].setAttribute('class', 'f snurr'), G[0].setAttribute('style', `transform-origin:${D.snurr[0]}px ${D.snurr[1]}px`);
  P(D.v, D.strekv ? 'v strekv' : 'v'); P(D.r, (D.strek ? 'r strek' : 'r') + (D.kjor ? ' kjor' : '')); if (D.felt) P('M78 58C90 34 110 34 122 58M80 50C92 20 108 20 120 50M62 58C52 22 148 22 138 58', 'r strek tynn'); if (D.tekst) { const t = el('text', { x: D.tekst[1], y: D.tekst[2], class: 'r tekst' }); t.textContent = D.tekst[0]; G.push(t); }
  if (D.d) { P(D.d, 'drag', { pathLength: 100 }); const c = el('circle', { r: 5, class: 'finger' }); c.append(el('animateMotion', { path: D.d, dur: '3.2s', repeatCount: 'indefinite', keyPoints: '0;0;1;1', keyTimes: '0;.08;.42;1', calcMode: 'linear' })); G.push(c); }
  (D.t || []).forEach(([x, y], i) => G.push(el('circle', { cx: x, cy: y, r: 5, class: 'trykk', style: `animation-delay:${(i * .22).toFixed(2)}s` })));
  return el('svg', { viewBox: '0 0 200 90', class: 'demo', 'aria-hidden': 'true' }, ...G);
}
