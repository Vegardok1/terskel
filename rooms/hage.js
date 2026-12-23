// Hagen. Hver ting er et frø. Samme ting gir alltid samme plante.
// To ekte vekstregler: romkolonisering (trær og busker) og L-systemer (urter, skjermplanter, bregner, solvekster).
const { sin, cos, abs, hypot, sqrt, min, max, floor, PI, pow, exp, atan2, ceil, log10, round } = Math;
const W = 46, HALF = 23, TAU = PI * 2, MAX = 12, GEN = 24;
const DOORS = [[0, HALF], [0, -HALF], [HALF, 0], [-HALF, 0]];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const unit = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mixc = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)); };
const c01 = c => rgb(c).map(v => pow(v / 255, 2.2)); // farger per punkt er lineære

// ---------- landet ----------
const pathX = z => 4.2 * sin((HALF - z) / W * TAU);
const pathZ = x => 1.1 * sin(x / HALF * PI);
const TREE = [8, -9.5];
function pathDist(x, z) { const s = abs(4.2 * TAU / W * cos((HALF - z) / W * TAU)); return min(abs(x - pathX(z)) / hypot(1, s), abs(z - pathZ(x)) + .25); }
function height(x, z) {
  const b = (cx, cz, sx, sz) => exp(-((x - cx) ** 2 / sx + (z - cz) ** 2 / sz));
  let h = 2.5 * b(TREE[0], TREE[1], 62, 60) + 1.7 * b(-12, -7, 70, 80) + 1.3 * b(14, 9, 60, 46) + .9 * b(-11, 11, 40, 40) + .16 * sin(x * .38 + 1) * cos(z * .31);
  const o = max(0, hypot(x, z) - 25), a = atan2(z, x); h += o * .032 * (1 + .7 * sin(a * 3 + 1.2) + .4 * sin(a * 7));
  for (const d of DOORS) h *= smooth(2.4, 9, hypot(x - d[0], z - d[1]));
  return h - .1 * (1 - smooth(.7, 1.7, pathDist(x, z))) * smooth(3, 7, HALF - max(abs(x), abs(z)) + 2);
}

// ---------- arveanlegg ----------
const HABITS = ['dendron', 'aria', 'anthe', 'umbella', 'opteris', 'helia'];
const LEAF = { // halve bladet som [langs, ut]
  lanceolata: [[[0, .02], [.25, .13], [.55, .14], [.8, .07], [1, 0]]],
  cordata: [[[-.15, .15], [.02, .38], [.34, .39], [.7, .19], [1, 0]]],
  rotunda: [[[0, .1], [.12, .36], [.5, .47], [.86, .32], [1, .06]]],
  linearis: [[[0, .02], [.45, .045], [.8, .035], [1, 0]]],
  dentata: [[[0, .04], [.17, .25], [.23, .15], [.42, .31], [.5, .18], [.69, .21], [.76, .1], [1, 0]]],
  lobata: [[[0, .03], [.16, .19], [.27, .08], [.42, .31], [.55, .12], [.71, .3], [.86, .16], [1, 0]]],
  palmata: null, pinnata: null,
};
const EPI = Object.keys(LEAF), SPECIES = new RegExp('([a-z]+?)(' + HABITS.join('|') + ')\\s+(' + EPI.join('|') + ')', 'i');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const speciesName = g => cap(g.stem) + g.habit + ' ' + g.leaf;
function genesOf(thing) {
  const text = thing.as('text'), src = (thing.has('text') && /[a-zæøå]{3}/i.test(text) ? text : thing.name + ' ' + text), m = SPECIES.exec(text), h = hash(text || thing.name);
  let stem, habit, leaf;
  if (m) [stem, habit, leaf] = [m[1].toLowerCase(), m[2].toLowerCase(), m[3].toLowerCase()];
  else { const word = (src.toLowerCase().match(/[a-zæøå]{3,}/g) || ['ukjent']).sort((a, b) => (b.length > 4) - (a.length > 4))[0]; stem = word.replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').slice(0, 7).replace(/[aeiouy]+$/, ''); if (stem.length < 2) stem = 'flor'; habit = HABITS[h % 6]; leaf = EPI[(h >>> 5) % EPI.length]; }
  const s = resample(norm(thing.as('series')), GEN).map(v => +v.toFixed(3)), g = { stem, habit, leaf, s, c: thing.as('color').toLowerCase(), num: thing.as('number') };
  const mel = thing.as('melody'); g.mel = (mel.some(x => x.n !== null) ? mel : [{ n: 67, b: 1 }]).slice(0, 24).map(x => ({ n: x.n, b: clamp(x.b, .25, 2) }));
  if (!m && thing.has('shape')) g.crown = shapeProfile(thing.as('shape'));
  if (thing.has('image')) { const im = thing.as('image'), r = rng(h); g.tint = Array.from({ length: 10 }, () => { const k = (floor(r() * im.h) * im.w + floor(r() * im.w)) * 3; return hex(im.d[k], im.d[k + 1], im.d[k + 2]); }); }
  return g;
}
function shapeProfile(s) { const o = new Array(10).fill(.08); let mx = .01; for (let k = 0; k < s.p.length; k += 3) { const j = clamp(floor((s.p[k + 1] + .5) * 10), 0, 9), r = hypot(s.p[k], s.p[k + 2]); o[j] = max(o[j], r); mx = max(mx, r); } return o.map(v => +(v / mx).toFixed(3)); }
const sizeOf = g => clamp(log10(1 + abs(g.num || 0)) / 3.4, 0, 1);

// ---------- skjelettet: noder med forelder ----------
function skeleton() { return { x: [], y: [], z: [], par: [], add(p, x, y, z) { this.x.push(x); this.y.push(y); this.z.push(z); this.par.push(p); return this.x.length - 1; } }; }
/** Romkolonisering: greinene vokser mot punkter i krona og tar dem etter tur. */
function colonise(g, R, { H, y0, rad, count, D, capN, crown }) {
  const K = skeleton(), ax = [], ay = [], az = [], near = [], nd = []; const lean = (g.s[1] - .5) * .5, la = g.s[2] * TAU;
  let k = K.add(-1, 0, 0, 0), y = 0, i = 0; const wob = (g.s[4] - .5) * .5; while (y < y0) { y += D; i++; k = K.add(k, cos(la) * lean * y * .5 + sin(i * .9) * wob * D, y, sin(la) * lean * y * .5 + cos(i * .7) * wob * D); }
  const cx = K.x[k], cz = K.z[k], prof = u => { const q = clamp(u, 0, 1) * (crown.length - 1), a = floor(q), b = min(crown.length - 1, a + 1); return mix(crown[a], crown[b], q - a); };
  for (let a = 0; a < count; a++) { const u = R(), an = R() * TAU, r = rad * prof(u) * sqrt(R()); ax.push(cx + cos(an) * r); ay.push(y0 * .85 + (H - y0 * .85) * u); az.push(cz + sin(an) * r); near.push(0); nd.push(1e9); }
  const meet = n => { for (let a = 0; a < ax.length; a++) if (near[a] >= 0) { const d = (ax[a] - K.x[n]) ** 2 + (ay[a] - K.y[n]) ** 2 + (az[a] - K.z[n]) ** 2; if (d < nd[a]) { nd[a] = d; near[a] = n; } if (d < D * D * 2.6) near[a] = -1; } };
  for (let n = 0; n < K.x.length; n++) meet(n);
  const kids = new Map();
  for (let it = 0; it < 140 && K.x.length < capN; it++) {
    const pull = new Map(); for (let a = 0; a < ax.length; a++) { const n = near[a]; if (n < 0) continue; const d = sqrt(nd[a]) || 1, v = pull.get(n) || [0, 0, 0]; v[0] += (ax[a] - K.x[n]) / d; v[1] += (ay[a] - K.y[n]) / d; v[2] += (az[a] - K.z[n]) / d; pull.set(n, v); }
    if (!pull.size) break; let born = 0;
    for (const [n, v] of pull) { if (K.x.length >= capN) break; let d = unit([v[0] + (R() - .5) * .3, v[1] + .12, v[2] + (R() - .5) * .3]); const tw = (g.s[(n * 5 + it) % GEN] - .5) * 1.1, c = cos(tw), s = sin(tw); d = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c]; const L = D * (.8 + .4 * g.s[(n + 7) % GEN]), q = [K.x[n] + d[0] * L, K.y[n] + d[1] * L, K.z[n] + d[2] * L]; const list = kids.get(n) || []; if (list.length > 2 || list.some(o => hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < D * .4)) continue; list.push(q); kids.set(n, list); meet(K.add(n, ...q)); born++; }
    if (!born) break;
  }
  return K;
}
/** L-system: en streng skrives om n ganger og tegnes av en «skilpadde» i rommet. */
const RULES = {
  anthe: { ax: 'A', A: 'F[&L]/F[&B]/A', B: 'F[&L]/F[&L]K', end: 'FK' },
  umbella: { ax: 'A', A: 'F[&L]/[&L]/A', end: 'FU', U: '[*GK]/[*GK]/[*GK]/[*GK]/[*GK]/[*GK]/[*GK]/[*GK]/[*GK]/[*GK]/[*GK]/[*GK]/[*GK]' },
  opteris: { ax: '[^P]/[^P]/[^P]/[^P]/[^P]/[^P]/[^P]/[^P]', P: 'f[<L][>L]P', end: '', endP: 'K' },
  helia: { ax: 'A', A: 'F[&L]/A', end: 'FFK' },
};
function rewrite(rule, n) { let s = rule.ax; for (let i = 0; i < n; i++) { let o = ''; for (const c of s) o += rule[c] && c !== 'U' && c.length === 1 && /[ABP]/.test(c) ? rule[c] : c; s = o; if (s.length > 4000) break; } return s.replace(/A/g, rule.end || '').replace(/B/g, 'K').replace(/P/g, rule.endP || '').replace(/U/g, rule.U || ''); }
function turtle(g, str, { step, pitch, tropism, roll, shrink }) {
  const K = skeleton(), leaves = [], flowers = []; const root = K.add(-1, 0, 0, 0); let st = { n: root, h: [0, 1, 0], l: [1, 0, 0], len: step, d: 0, q: 0 }, stack = [], a = 0, b = 0; const next = () => g.s[a++ % GEN], nextL = () => g.s[(b++ * 7 + 3) % GEN];
  const turn = (v, ax, t) => { const c = cos(t), s = sin(t), x = cross(ax, v), k = (ax[0] * v[0] + ax[1] * v[1] + ax[2] * v[2]) * (1 - c); return [v[0] * c + x[0] * s + ax[0] * k, v[1] * c + x[1] * s + ax[1] * k, v[2] * c + x[2] * s + ax[2] * k]; };
  const go = (L, parts) => { for (let i = 0; i < parts; i++) { st.h = unit([st.h[0], st.h[1] + tropism * (st.d ? 1.6 : .5), st.h[2]]); let l = cross(cross(st.h, st.l), st.h); st.l = hypot(...l) > .01 ? unit(l) : [1, 0, 0]; st.n = K.add(st.n, K.x[st.n] + st.h[0] * L / parts, max(.02, K.y[st.n] + st.h[1] * L / parts), K.z[st.n] + st.h[2] * L / parts); } };
  for (const c of str) {
    if (c === 'F' || c === 'f') { go(st.len * (.72 + .56 * nextL()), 2); st.len *= shrink; st.q++; }
    else if (c === 'G') go(st.len * (.95 + .3 * nextL()), 3);
    else if (c === '&') st.h = turn(st.h, st.l, pitch * (.65 + .7 * next()));
    else if (c === '*') st.h = turn(st.h, st.l, .25 + .75 * sqrt((st.u = (st.u || 0) + 1, (stack.length ? (stack[stack.length - 1].u = (stack[stack.length - 1].u || 0) + 1) : 1) / 13)) * (.8 + .4 * next()));
    else if (c === '^') st.h = turn(st.h, st.l, .3 + pitch * next());
    else if (c === '/') st.l = turn(st.l, st.h, roll);
    else if (c === '<' || c === '>') { const s = c === '<' ? 1 : -1, up = abs(st.h[1]) > .95 ? [1, 0, 0] : [0, 1, 0], side = unit(cross(st.h, up)); st.h = unit([st.h[0] * .45 + side[0] * s, st.h[1] * .45 + side[1] * s + .1, st.h[2] * .45 + side[2] * s]); }
    else if (c === '[') { stack.push(st); st = { ...st, h: [...st.h], l: [...st.l], d: st.d + 1, len: st.len * .8, u: 0 }; }
    else if (c === ']') st = stack.pop();
    else if (c === 'L') leaves.push({ n: st.n, d: st.h, q: st.q }); else if (c === 'K') flowers.push({ n: st.n, d: st.h });
  }
  return { K, leaves, flowers };
}

// ---------- blader og kronblader ----------
function template(outlines, fold) { const v = [], ix = [], sh = []; for (const o of outlines) { const c = cos(o.a || 0), s = sin(o.a || 0), L = o.l || 1, b = v.length / 3; o.p.forEach(([al, w], i) => { for (const e of [-1, 0, 1]) { const u = (e ? al : max(0, al)) * L, q = e * w * (o.w || 1); v.push((o.u || 0) + u * c - q * s, (o.v || 0) + u * s + q * c, abs(q) * fold); sh.push(e ? 1 : .78); } if (i) { const k = b + (i - 1) * 3; ix.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4); } }); } return { v, ix, sh, n: v.length / 3 }; }
function leafTemplate(g) {
  const w = .75 + .6 * g.s[3], small = [[0, .03], [.4, .17], [1, 0]];
  if (g.leaf === 'palmata') return template([-1.35, -.7, 0, .7, 1.35].map((a, i) => ({ p: small, a, l: [.6, .85, 1, .85, .6][i], w: w * 1.1 })), .35);
  if (g.leaf === 'pinnata') return template([{ p: [[0, .012], [.95, .008]] }, ...[.25, .5, .75].flatMap((u, i) => [1, -1].map(s => ({ p: small, a: s * 1.05, l: .42 - i * .07, u, w }))), { p: small, u: .85, l: .32, w }], .3);
  return template([{ p: LEAF[g.leaf][0], w }], .42);
}

// ---------- planten ----------
function design(g, big) {
  const R = rng(hash(JSON.stringify([g.stem, g.habit, g.leaf, g.s, g.c, g.num]))), z = sizeOf(g), h = hash(g.stem + g.leaf); let K, leaves = [], flowers = [], leafS, flowS, tip, H, stemG = .5;
  const crown = big ? [.55, .85, 1, .98, .9, .7, .35] : (g.crown || resample(g.s, 8).map((v, i) => (.32 + .68 * v) * [.75, 1, 1, 1, .95, .85, .7, .5][i]));
  if (g.habit === 'dendron' || g.habit === 'aria') {
    const tree = g.habit === 'dendron'; H = big ? 7.4 : tree ? mix(2.3, 5, z) : mix(1.1, 2.3, z);
    K = colonise(g, R, { H, y0: H * (big ? .3 : tree ? .36 : .1), rad: big ? 4.7 : H * (tree ? .4 : .6), count: big ? 520 : 190, D: H / (big ? 24 : tree ? 21 : 13), capN: big ? 1100 : 340, crown }); leafS = big ? .3 : tree ? .17 + .06 * H : .22 + .06 * H; flowS = tree ? .12 + .032 * H : .14 + .035 * H; tip = .0055 * sqrt(H) + .003; stemG = tree ? .12 : .35;
    const kid = new Array(K.x.length).fill(0); for (let i = 1; i < K.x.length; i++) kid[K.par[i]]++; const dir = i => { const p = max(0, K.par[i]); return unit([K.x[i] - K.x[p] + 1e-6, K.y[i] - K.y[p], K.z[i] - K.z[p]]); };
    for (let i = 3; i < K.x.length; i++) { const d = dir(i); if (!kid[i]) { flowers.push({ n: i, d: unit([d[0], d[1] + .35, d[2]]) }); } if (kid[i] < 2 && K.y[i] > H * .22) for (let e = 0; e < (kid[i] ? 1 : 3); e++) { const a = i * 2.4 + e * 2.1; leaves.push({ n: i, d: unit([d[0] * .7 + cos(a), d[1] * .5 + .25 * sin(a * 3), d[2] * .7 + sin(a)]), q: 0 }); } }
  } else {
    const n = { anthe: 3 + round(z * 2), umbella: 4 + round(z * 3), opteris: 9 + round(z * 4), helia: 7 + round(z * 6) }[g.habit]; H = { anthe: mix(1.2, 2.7, z), umbella: mix(1.3, 3, z), opteris: mix(1.1, 2.4, z), helia: mix(1.4, 3.3, z) }[g.habit];
    const step = { anthe: H / (2 * n + 1) * 1.25, umbella: H / (n + 2) * 1.15, opteris: H / n * 1.25, helia: H / (n + 2) * 1.1 }[g.habit];
    const o = turtle(g, rewrite(RULES[g.habit], n), { step, pitch: { anthe: 1, umbella: 1.15, opteris: .55, helia: 1.2 }[g.habit], tropism: { anthe: .09, umbella: .05, opteris: -.036, helia: .03 }[g.habit], roll: g.habit === 'opteris' ? TAU / 8 : (h & 1024) && g.habit === 'anthe' ? PI / 2 : 2.39996, shrink: g.habit === 'opteris' ? .97 : .985 });
    K = o.K; leaves = o.leaves; flowers = o.flowers; for (const f of flowers) { const k = g.habit === 'helia' ? 1.15 : g.habit === 'umbella' ? .12 : .45; f.d = unit([f.d[0], f.d[1] * (k > 1 ? .6 : 1), f.d[2] + k]); }
    leafS = { anthe: .24 + .12 * H, umbella: .4 + .12 * H, opteris: .26 + .12 * H, helia: .36 + .14 * H }[g.habit]; flowS = { anthe: .17 + .07 * H, umbella: .13 + .035 * H, opteris: .12, helia: .34 + .11 * H }[g.habit]; tip = .008 + .002 * H;
    if (g.habit === 'opteris') for (const l of leaves) l.s = sin(PI * clamp((l.q + .8) / (n + 1.4), .06, 1)) * .9 + .12; else for (const l of leaves) l.s = 1.15 - .5 * l.q / (n * 2);
  }
  const T = leafTemplate(g), maxL = floor((big ? 5200 : 1900) / T.n); if (leaves.length > maxL) { const st = leaves.length / maxL; leaves = Array.from({ length: maxL }, (_, i) => leaves[floor(i * st)]); }
  const petals = g.habit === 'helia' ? 13 + (h >>> 3) % 8 : g.habit === 'umbella' ? 5 : 5 + (h >>> 3) % 4, maxF = big ? 1 : min(26, floor(1500 / (petals * 12 + 7))); if (flowers.length > maxF) { const st = flowers.length / maxF; flowers = Array.from({ length: maxF }, (_, i) => flowers[floor(i * st)]); }
  if (!flowers.length) flowers = [{ n: K.x.length - 1, d: [0, 1, 0] }];
  // tykkelse etter da Vincis regel: tverrsnittet av greinene er lik tverrsnittet av stammen
  const N = K.x.length, len = new Float32Array(N), r = new Float32Array(N), acc = new Float32Array(N), main = new Int32Array(N).fill(-1); let far = .01;
  for (let i = 1; i < N; i++) { const p = K.par[i]; len[i] = len[p] + hypot(K.x[i] - K.x[p], K.y[i] - K.y[p], K.z[i] - K.z[p]); far = max(far, len[i]); }
  for (let i = N - 1; i >= 0; i--) { r[i] = max(tip, pow(acc[i], 1 / 2.35)); const p = K.par[i]; if (p >= 0) { acc[p] += pow(r[i], 2.35) * 1.012; if (main[p] < 0 || r[i] > r[main[p]]) main[p] = i; } }
  const tau = Float32Array.from(len, v => v / far * .8);
  return { g, R, K, N, r, tau, main, leaves, flowers, T, petals, leafS, flowS, H, stemG, h };
}
const petalOutline = (h, w) => [[[0, .05], [.35, .62 * w], [.78, .72 * w], [1, .2 * w]], [[0, .05], [.4, .6 * w], [.75, .4 * w], [1, 0]], [[0, .04], [.4, .5 * w], [.86, .82 * w], [.97, .3 * w]], [[0, .08], [.35, .36 * w], [.8, .4 * w], [1, .16 * w]]][h & 3];

class Plant {
  constructor(w, g, x, z, o = {}) {
    const P = design(g, o.big); Object.assign(this, P); this.w = w; this.x = x; this.z = z; this.y = height(x, z) - .03; this.yaw = ((hash(x.toFixed(2) + z.toFixed(2)) % 100) / 100 - .5) * .9 - clamp(x * .03, -.5, .5); this.age = o.grown ? 1.3 : 0; this.saved = !!o.saved; this.name = speciesName(g); this.ph = P.R() * 9; this.wilt = 0; this.picked = 0; this.big = !!o.big;
    this.group = w.group({ pos: [x, this.y, z], rot: [0, this.yaw, 0] }); this.buildWood(); this.buildLeaves(); this.pose(this.age); this.flutter(0, .3);
    const pick = this.onPick = at => o.onPick && o.onPick(this, at);
    this.wood = w.mesh({ positions: this.wp, indices: this.wi, colors: this.wc, rough: .9, parent: this.group, onClick: pick }); this.fol = w.mesh({ positions: this.fp, indices: this.fi, colors: this.fc, rough: .75, double: true, parent: this.group, onClick: pick }); this.wp = this.wood.positions; this.fp = this.fol.positions;
    if (!o.big) { const lx = x + (x < pathX(z) ? .55 : -.55), lz = z + .5, ly = height(lx, lz); this.sign = w.group({ pos: [lx, ly, lz], rot: [0, (x < pathX(z) ? .35 : -.35), 0] }); w.box({ size: [.025, .4, .018], pos: [0, .18, -.012], color: '#5d5346', parent: this.sign }); const lw = .1 + this.name.length * .0225; w.box({ size: [lw, .085, .012], pos: [0, .4, 0], rot: [-.35, 0, 0], color: '#f4efe0', rough: .6, parent: this.sign }); w.text({ text: this.name, size: .04, font: 'serif', color: '#33443a', align: 'center', pos: [0, .403, .012], rot: [-.35, 0, 0], parent: this.sign }); }
  }
  buildWood() { // hver node har en ring; sidegreiner får en egen startring
    const { K, N, r, main } = this, M = this.big ? 7 : 5; this.M = M; const ring = [], fr = new Array(N), ix = [], col = []; const bark = c01(mixc(hsl(20 + this.h % 24, .22, .34), '#6f7f4c', this.stemG)), young = c01(hsl(82 + this.h % 40, .34, .42)); fr[0] = [[1, 0, 0], [0, 0, 1]]; ring.push([0, 0, r[0] * 1.35, 0]);
    const at = new Int32Array(N); for (let i = 1; i < N; i++) { const p = K.par[i], d = unit([K.x[i] - K.x[p], K.y[i] - K.y[p] + 1e-7, K.z[i] - K.z[p]]); let a = fr[p][0]; const k = a[0] * d[0] + a[1] * d[1] + a[2] * d[2]; a = [a[0] - d[0] * k, a[1] - d[1] * k, a[2] - d[2] * k]; if (hypot(...a) < .05) a = cross(d, [.31, .2, .93]); a = unit(a); fr[i] = [a, cross(a, d)]; let from = at[p]; if (main[p] !== i) { from = ring.length; ring.push([p, i, min(r[i] * 1.12, r[p]), i]); } at[i] = ring.length; ring.push([i, i, r[i], i]); for (let e = 0; e < M; e++) { const f = (e + 1) % M, A = from * M, B = at[i] * M; ix.push(A + e, A + f, B + e, A + f, B + f, B + e); } }
    for (const [n] of ring) { const t = clamp((r[n] - .006) / (this.H * .012), 0, 1); for (let e = 0; e < M; e++) { const s = .86 + .14 * cos(e * 2.5 + n); col.push(mix(young[0], bark[0], t) * s, mix(young[1], bark[1], t) * s, mix(young[2], bark[2], t) * s); } }
    this.ring = ring; this.fr = fr; this.wi = ix; this.wc = col; this.wp = new Float32Array(ring.length * M * 3); this.cx = new Float32Array(N); this.cy = new Float32Array(N); this.cz = new Float32Array(N);
  }
  buildLeaves() {
    const { T, leaves, flowers, petals, g, h, R } = this, ix = [], col = []; const hue = 76 + (h >>> 7) % 66, base = hsl(hue, .2 + .16 * g.s[5], .3 + .12 * g.s[6]), light = mixc(base, '#d9d59a', .38); let v = 0;
    for (const l of leaves) { const c = c01(mixc(base, light, R() * .9)); l.s = (l.s || 1) * this.leafS * (.8 + .4 * R()); const d = l.d; let s = cross(d, [0, 1, 0]); if (hypot(...s) < .1) s = [1, 0, 0]; s = unit(s); const ro = (R() - .5) * .8, nn = cross(s, d); l.S = [s[0] * cos(ro) + nn[0] * sin(ro), s[1] * cos(ro) + nn[1] * sin(ro), s[2] * cos(ro) + nn[2] * sin(ro)]; l.N = cross(l.S, d); l.ph = R() * TAU; l.t = this.tau[l.n] + .02; l.g = 0; for (let k = 0; k < T.n; k++) { const q = T.sh[k] * (.8 + .3 * clamp(T.v[k * 3], 0, 1)); col.push(c[0] * q, c[1] * q, c[2] * q); } for (const k of T.ix) ix.push(v + k); v += T.n; }
    this.leafV = v; const [ch, cs, cl] = toHsl(g.c), pet = hsl(ch, cs, clamp(cl, .5, .84)), heart = c01(hsl(ch + (h & 64 ? 24 : -20), min(1, cs * 1.05 + .05), clamp(cl * .66, .2, .56))), mid = c01(cl > .75 || (h & 128) ? '#e7b23c' : '#5b3a2a'); const pw = min(.95, 2.7 / petals + .1) * (.8 + .4 * g.s[8]); this.PT = template([{ p: petalOutline(h >>> 9, pw * .62) }], -.25); let beats = 0; const tot = flowers.reduce((a, _, i) => a + g.mel[i % g.mel.length].b, 0);
    flowers.forEach((f, i) => { const m = g.mel[i % g.mel.length]; f.note = m.n; f.b = m.b; f.t = .82 + .34 * beats / tot; beats += m.b; f.s = this.flowS * (m.n === null ? .5 : clamp(1.3 - (m.n - 48) / 60, .7, 1.4)); f.open = m.n === null ? .35 : 1.05 + .35 * g.s[(i + 9) % GEN]; f.ph = R() * TAU; f.g = 0; f.sung = this.age > 1; const c = c01(g.tint ? hsl(toHsl(g.tint[i % g.tint.length])[0], toHsl(g.tint[i % g.tint.length])[1], clamp(toHsl(g.tint[i % g.tint.length])[2], .45, .85)) : pet); f.c = g.tint ? g.tint[i % g.tint.length] : g.c;
      const u = abs(f.d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; f.X = unit(cross(f.d, u)); f.Y = cross(f.d, f.X);
      for (let k = 0; k < petals; k++) { const e = .9 + .14 * (k % 2); for (let q = 0; q < this.PT.n; q++) { const a = smooth(.05, .5, this.PT.v[q * 3]) * (this.PT.sh[q] > .9 ? 1 : .88); col.push(mix(heart[0], c[0], a) * e, mix(heart[1], c[1], a) * e, mix(heart[2], c[2], a) * e); } for (const q of this.PT.ix) ix.push(v + q); v += this.PT.n; }
      if (g.habit === 'helia') { f.fl = v; for (let k = 0; k < 90; k++) { const q = k / 90, c2 = [mix(mid[0], .9, q * .6), mix(mid[1], .6, q * .6), mix(mid[2], .09, q * .5)]; for (let e = 0; e < 4; e++) col.push(c2[0] * (e < 2 ? 1 : .7), c2[1] * (e < 2 ? 1 : .7), c2[2] * (e < 2 ? 1 : .7)); ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 4; } }
      else { for (let e = 0; e < 7; e++) col.push(mid[0] * (e ? .8 : 1.1), mid[1] * (e ? .8 : 1.1), mid[2] * (e ? .8 : 1.1)); for (let e = 0; e < 6; e++) ix.push(v, v + 1 + e, v + 1 + (e + 1) % 6); v += 7; } });
    this.fi = ix; this.fc = col; this.fp = new Float32Array(v * 3); }
  /** Regn ut hvor langt planten har vokst. g går fra 0 til 1,3. */
  pose(g) {
    const { K, N, tau, cx, cy, cz, ring, fr, M, wp } = this; for (let i = 0; i < N; i++) { const p = K.par[i]; if (p < 0) { cx[i] = K.x[i]; cy[i] = K.y[i]; cz[i] = K.z[i]; continue; } const k = clamp((g - tau[p]) / (tau[i] - tau[p] + 1e-5), 0, 1); if (k <= 0) { cx[i] = cx[p]; cy[i] = cy[p]; cz[i] = cz[p]; } else { cx[i] = K.x[p] + (K.x[i] - K.x[p]) * k; cy[i] = K.y[p] + (K.y[i] - K.y[p]) * k; cz[i] = K.z[p] + (K.z[i] - K.z[p]) * k; } }
    let o = 0; for (const [n, own, r, f] of ring) { const q = smooth(-.01, .55, g - tau[own]) * r, a = fr[f][0], b = fr[f][1]; for (let e = 0; e < M; e++) { const c = cos(e / M * TAU) * q, s = sin(e / M * TAU) * q; wp[o++] = cx[n] + a[0] * c + b[0] * s; wp[o++] = cy[n] + a[1] * c + b[1] * s; wp[o++] = cz[n] + a[2] * c + b[2] * s; } }
    for (const l of this.leaves) l.g = smooth(0, .2, g - l.t); for (const f of this.flowers) f.g = smooth(0, .13, g - f.t);
  }
  /** Flytt blader og blomster litt i vinden. */
  flutter(t, wind) {
    const { fp, T, PT, leaves, flowers, cx, cy, cz, petals } = this, tv = T.v, pv = PT.v; let o = 0;
    for (const l of leaves) { const a = sin(t * 2.6 + l.ph) * wind * .34 + wind * .12 + (1 - l.g) * .9, c = cos(a), s = sin(a), sc = l.s * l.g, { d, S, N, n } = l, x = cx[n], y = cy[n], z = cz[n]; const d0 = (d[0] * c + N[0] * s) * sc, d1 = (d[1] * c + N[1] * s) * sc, d2 = (d[2] * c + N[2] * s) * sc, n0 = (N[0] * c - d[0] * s) * sc, n1 = (N[1] * c - d[1] * s) * sc, n2 = (N[2] * c - d[2] * s) * sc, s0 = S[0] * sc, s1 = S[1] * sc, s2 = S[2] * sc; for (let k = 0; k < tv.length; k += 3) { const u = tv[k], q = tv[k + 1], e = tv[k + 2] - .3 * u * u; fp[o++] = x + d0 * u + s0 * q + n0 * e; fp[o++] = y + d1 * u + s1 * q + n1 * e; fp[o++] = z + d2 * u + s2 * q + n2 * e; } }
    for (const f of flowers) { const wx = sin(t * 1.7 + f.ph) * wind * .16, wz = cos(t * 1.4 + f.ph * 2) * wind * .16, A = unit([f.d[0] + wx, f.d[1], f.d[2] + wz]), X = f.X, Y = f.Y, sc = f.s * f.g, th = mix(.12, f.open, f.g * f.g), ct = cos(th), st = sin(th), x = cx[f.n], y = cy[f.n], z = cz[f.n], helia = f.fl !== undefined, in0 = helia ? .36 : .07;
      for (let k = 0; k < petals; k++) { const ph = k / petals * TAU + (k % 2) * .06, c = cos(ph), s = sin(ph), r0 = X[0] * c + Y[0] * s, r1 = X[1] * c + Y[1] * s, r2 = X[2] * c + Y[2] * s, t0 = Y[0] * c - X[0] * s, t1 = Y[1] * c - X[1] * s, t2 = Y[2] * c - X[2] * s; for (let q = 0; q < pv.length; q += 3) { const u = pv[q], v = pv[q + 1] * sc, e = (pv[q + 2] + .28 * u * u) * sc, w = u * sc, i = in0 * sc; fp[o++] = x + r0 * i + (A[0] * ct + r0 * st) * w + t0 * v + (A[0] * st - r0 * ct) * e; fp[o++] = y + r1 * i + (A[1] * ct + r1 * st) * w + t1 * v + (A[1] * st - r1 * ct) * e; fp[o++] = z + r2 * i + (A[2] * ct + r2 * st) * w + t2 * v + (A[2] * st - r2 * ct) * e; } }
      if (helia) for (let k = 0; k < 90; k++) { const r = .43 * sqrt((k + .5) / 90) * sc, a = k * 2.39996, c = cos(a), s = sin(a), e = .034 * sc, up = (.13 - .1 * k / 90) * sc; for (let j = 0; j < 4; j++) { const rr = r + (j & 1 ? e : -e), tt = j & 2 ? e : -e, X0 = c * rr - s * tt, Y0 = s * rr + c * tt, el = up + (j & 1 ? 0 : .03 * sc); fp[o++] = x + X[0] * X0 + Y[0] * Y0 + A[0] * el; fp[o++] = y + X[1] * X0 + Y[1] * Y0 + A[1] * el; fp[o++] = z + X[2] * X0 + Y[2] * Y0 + A[2] * el; } }
      else for (let e = 0; e < 7; e++) { const a = e / 6 * TAU, r = e ? .17 * sc : 0, el = (e ? .05 : .2) * sc, X0 = cos(a) * r, Y0 = sin(a) * r; fp[o++] = x + X[0] * X0 + Y[0] * Y0 + A[0] * el; fp[o++] = y + X[1] * X0 + Y[1] * Y0 + A[1] * el; fp[o++] = z + X[2] * X0 + Y[2] * Y0 + A[2] * el; } }
  }
  flowerPos(i) { const f = this.flowers[i], c = cos(this.yaw), s = sin(this.yaw), x = this.cx[f.n] + f.d[0] * .06, z = this.cz[f.n] + f.d[2] * .06; return [this.x + x * c + z * s, this.y + this.cy[f.n] + f.d[1] * .06, this.z - x * s + z * c]; }
  /** Lag maskene på nytt når planten er ferdig, slik at klikk treffer hele planten. */
  settle() { const { w, group } = this; for (const k of ['wood', 'fol']) { const o = this[k]; this[k] = w.mesh({ positions: o.positions, indices: k === 'wood' ? this.wi : this.fi, colors: k === 'wood' ? this.wc : this.fc, rough: .8, double: k === 'fol', parent: group, onClick: this.onPick }); o.remove(); } this.wp = this.wood.positions; this.fp = this.fol.positions; }
  sway(t, wind) { const k = this.big ? .004 : this.habitSoft ?? (this.habitSoft = /dendron|aria/.test(this.g.habit) ? .014 : .034), a = wind * k * (1.2 + sin(t * 1.25 + this.ph)), b = wind * k * .6 * sin(t * .9 + this.ph * 2); this.group.set({ rot: [b, this.yaw, -a] }); }
  remove() { this.sign && this.sign.remove(); this.wood.remove(); this.fol.remove(); this.group.remove(); }
}
/** Blomsten som lukket form på 1 meter, så den kan bæres og kanskje skrives ut. */
function flowerShape(pl) {
  const p = [], i = []; const blade = (o, D, S, N, b, wd, curl) => { const k0 = p.length / 3; o.forEach(([u, q], a) => { const e = curl * u * u, th = .035 * (1 - .6 * u); for (const [v, n] of [[-1, .02], [0, 0], [1, .02], [0, -th]]) p.push(...[0, 1, 2].map(k => +(b[k] + D[k] * u * wd + S[k] * v * max(.02, q) * wd + N[k] * (e * wd + n)).toFixed(4))); if (a) for (let e2 = 0; e2 < 4; e2++) { const A = k0 + (a - 1) * 4, f = (e2 + 1) % 4; i.push(A + e2, A + 4 + e2, A + f, A + f, A + 4 + e2, A + 4 + f); } }); const l = p.length / 3 - 4; i.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3, l, l + 2, l + 1, l, l + 3, l + 2); };
  const n = pl.petals, h = pl.h, pw = min(.95, 2.7 / n + .1) * (.8 + .4 * pl.g.s[8]) * .62, o = petalOutline(h >>> 9, pw); for (let k = 0; k < n; k++) { const a = k / n * TAU, c = cos(a), s = sin(a), th = 1.12; blade(o, [c * sin(th), cos(th), s * sin(th)], [-s, 0, c], [-c * cos(th), sin(th), -s * cos(th)], [c * .04, .18, s * .04], .44, .25); }
  const t = LEAF[pl.g.leaf] ? LEAF[pl.g.leaf][0] : LEAF.lanceolata[0]; for (const s of [1, -1]) blade(t.map(([u, q]) => [max(0, u), q]), unit([s, .55, .2 * s]), [0, 0, s], unit([-.5 * s, 1, 0]), [0, s > 0 ? -.3 : -.18, 0], .36, -.15);
  const ringN = (y, r) => { const k = p.length / 3; for (let e = 0; e < 8; e++) p.push(+(cos(e / 8 * TAU) * r).toFixed(4), y, +(sin(e / 8 * TAU) * r).toFixed(4)); return k; }; let a = ringN(-.5, .035); const first = a; for (const [y, r] of [[.1, .028], [.17, .1], [.23, .12], [.28, .07]]) { const b = ringN(y, r); for (let e = 0; e < 8; e++) { const f = (e + 1) % 8; i.push(a + e, b + e, a + f, a + f, b + e, b + f); } a = b; } p.push(0, -.5, 0, 0, .3, 0); const c = p.length / 3; for (let e = 0; e < 8; e++) { const f = (e + 1) % 8; i.push(c - 2, first + e, first + f, c - 1, a + f, a + e); } return { p, i };
}
/** Frøet arver fra mor, og fra far hvis en bie har vært innom med pollen. */
function breed(mother, father, i, R) {
  const m = mother.g, f = father ? father.g : m, cut = 6 + floor(R() * 12), s = m.s.map((v, k) => +clamp((k < cut ? v : f.s[k]) + (R() - .5) * .12, 0, 1).toFixed(3)); const half = ceil(m.mel.length / 2), fh = f.mel.slice(floor(f.mel.length / 2));
  return { stem: m.stem, habit: m.habit, leaf: father && R() < .5 ? f.leaf : m.leaf, s, c: father ? mixc(mother.flowers[i].c, f.c, .4) : mother.flowers[i].c, num: +((abs(m.num) + abs(f.num)) / 2).toPrecision(5), mel: father ? [...m.mel.slice(0, half), ...fh] : m.mel };
}
const BUILTIN = [ // eksempelfrø, slik at hagen aldri er tom
  [{ text: 'Kveldopteris linearis', color: '#e6b96a', number: 1200, series: [3, 5, 6, 4, 7, 5, 8, 6, 4], melody: [55, null, 62, 67].map(n => ({ n, b: .5 })) }, 4.9, 17.9],
  [{ text: 'Rimanthe dentata', color: '#c86f9e', number: 260, series: [7, 3, 5, 8, 4, 6, 2, 7, 5], melody: [64, 71, 74, null, 76, 71].map(n => ({ n, b: .5 })) }, -6.6, 15.4],
  [{ text: 'Morgenanthe cordata', color: '#e8553f', number: 900, series: [2, 5, 3, 8, 6, 9, 4, 7, 5, 8, 3, 6], melody: [62, 66, 69, null, 71, 69, 74, 66].map((n, i) => ({ n, b: i % 3 ? .5 : 1 })) }, -1.5, 14.2],
  [{ text: 'Regnumbella pinnata', color: '#f2ede0', number: 1400, series: [1, 4, 7, 5, 3, 6, 8, 9, 7, 4, 2, 5], melody: [57, 64, 69, 73, 76, 73].map(n => ({ n, b: .5 })) }, 6.3, 14.6],
  [{ text: 'Skyggopteris lanceolata', color: '#b9a2dc', number: 700, series: [5, 6, 4, 7, 3, 8, 2, 8, 3, 7], melody: [60, 64, null, 67].map(n => ({ n, b: .5 })) }, -4.4, 10.6],
  [{ text: 'Lyshelia lobata', color: '#f0b429', number: 1900, series: [3, 4, 6, 5, 7, 6, 8, 7, 9, 6], melody: [{ n: 55, b: 2 }] }, 1.3, 9],
  [{ text: 'Havdendron rotunda', color: '#ef8fa0', number: 1100, series: [6, 3, 7, 4, 8, 9, 6, 5, 3, 7, 5], melody: [60, 67, 72, 76, null, 74, 72].map(n => ({ n, b: .5 })) }, -7.4, 1.8],
  [{ text: 'Duggaria rotunda', color: '#5f86cf', number: 500, series: [4, 8, 5, 9, 6, 7, 3, 5], melody: [64, 67, 71, null, 74, 71, 67].map(n => ({ n, b: .5 })) }, 7.2, 7.6],
];

room({
  id: 'hage', name: 'Hagen', about: 'Legg noe på jorda, så vokser det til sin egen plante.', size: [W, 14, W], accent: '#7c9a5e',
  setup(w) {
    w.env({ sky: ['#7fa9b5', '#fbdcb9'], fog: ['#efd3bd', 24, 300], ambient: ['#cfe0dc', 1.05], sun: { dir: [.2, .22, -1], color: '#ffd9a6', intensity: 2.1 }, floor: { kind: 'none', color: '#8fa46d' }, walls: null, ceiling: null });
    const S = this.S = { plants: [], seeds: [], bees: [], tick: 0, chime: 0, bird: 5, blooms: [], pal: [] };
    this.land(w); this.scenery(w);
    // morstreet: en kvist får farge fra hver ting som er plantet her
    const saved = w.saved && Array.isArray(w.saved.plants) ? w.saved : { plants: [], pal: [] }; S.pal = (saved.pal || []).slice(-40);
    this.motherTree(w);
    const own = saved.plants.slice(-MAX), keep = BUILTIN.slice(0, max(0, MAX - own.length)).map(([f, x, z]) => ({ g: genesOf(new Thing({ name: f.text, facets: f })), x, z }));
    for (const b of keep) this.plant(w, b.g, b.x, b.z, { grown: true }); for (const b of own) try { this.plant(w, b.g, b.x, b.z, { grown: true, saved: true }); } catch { /* gammel lagring som ikke passer lenger */ }
    // bier som bærer pollen mellom plantene
    S.beeMesh = w.instances({ shape: 'sphere', count: 18, color: '#d79a2b', rough: .6 }); for (let i = 0; i < 6; i++) S.bees.push({ pl: null, f: 0, from: [0, 1, 10], to: [0, 1, 10], k: 1, wait: i * .7, ph: i * 1.7, pos: [0, 1, 10] });
    S.petals = w.instances({ shape: 'disc', count: 70, color: '#f7e3d0', double: true }); S.pd = Array.from({ length: 70 }, () => ({ x: 0, y: -9, z: 0, v: 0, ph: w.random() * 9, s: 0 })); S.pd.forEach((p, i) => this.dropPetal(w, p, i, true));
    S.dust = w.points({ count: 90, size: .035, soft: true, add: true }); for (let i = 0; i < 90; i++) { S.dust.data.set([(w.random() - .5) * 30, .4 + w.random() * 3.4, -14 + w.random() * 32], i * 3); S.dust.colors.set([.5, .38, .2], i * 3); }
  },
  land(w) {
    const n = 101, step = W / (n - 1), ax = [-100, -80, -64, -51, -41, -33.5, -28, -25]; const inner = Array.from({ length: n }, (_, i) => -HALF + i * step), axis = [...ax, ...inner, ...ax.map(v => -v).reverse()], m = axis.length, pos = new Float32Array(m * m * 3), col = new Float32Array(m * m * 3), ix = [];
    const low = c01('#4d6b57'), hi = c01('#94955f'), warm = c01('#c9a873'), shade = c01('#3a5a54'), r = rng(4);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = axis[i], z = axis[j], k = (j * m + i) * 3, h = height(x, z); pos[k] = x; pos[k + 1] = h; pos[k + 2] = z; const t = clamp(h / 3, 0, 1), sl = clamp((height(x + .5, z) - height(x - .5, z)) * .9 + (height(x, z + .5) - height(x, z - .5)) * 1.2, -1, 1), q = .5 + .5 * sin(x * .7 + sin(z * .5) * 2) * cos(z * .6), edge = 1 - smooth(.7, 1.8, pathDist(x, z)); const rake = .5 + .5 * sin(pathDist(x, z) * 1.75 + sin(x * .21) * .8 + sin(z * .17)); for (let c = 0; c < 3; c++) { let v = mix(low[c], hi[c], clamp(t * .55 + .14 * q + .42 * rake * smooth(1.4, 3, pathDist(x, z)), 0, 1)); v = sl > 0 ? mix(v, warm[c], sl * .5) : mix(v, shade[c], -sl * .55); v = mix(v, warm[c], edge * .4); col[k + c] = v * (.96 + .07 * r()); } if (i < m - 1 && j < m - 1) { const a = j * m + i; ix.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } }
    w.mesh({ positions: pos, indices: ix, colors: col, rough: 1 }); const hs = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) hs.push(height(inner[i], inner[j])); w.ground({ w: W, d: W, nx: n, nz: n, heights: hs });
    const ribbon = (f, a, b, half) => { const p = [], c = [], q = [], N = 100, s = c01('#d8c8ab'), e = c01('#b9a27c'); for (let i = 0; i <= N; i++) { const t = mix(a, b, i / N), [x, z] = f(t), [x2, z2] = f(t + .05), d = hypot(x2 - x, z2 - z) || 1, nx = -(z2 - z) / d, nz = (x2 - x) / d; for (let k = -2; k <= 2; k++) { const o = k / 2 * half * (1 + .12 * sin(i * .9 + k)), X = x + nx * o, Z = z + nz * o; p.push(X, height(X, Z) + (abs(k) === 2 ? -.03 : .035), Z); const v = abs(k) / 2; c.push(...s.map((u, j) => mix(u, e[j], v) * (.97 + .05 * sin(i * 2.3 + k * 1.9)))); if (i && k < 2) { const g = (i - 1) * 5 + k + 2; q.push(g, g + 1, g + 5, g + 1, g + 6, g + 5); } } } w.mesh({ positions: p, indices: q, colors: c, rough: 1, double: true }); };
    ribbon(t => [pathX(t), t], HALF + 1.5, -HALF - 1.5, .95); ribbon(t => [t, pathZ(t)], -HALF - 1.5, -1, .7); ribbon(t => [t, pathZ(t)], 1, HALF + 1.5, .7);
  },
  scenery(w) {
    const R = rng(77);
    // sola og blånene, lag på lag som i et tresnitt
    w.disc({ r: 8.2, pos: [26, 29, -108], color: '#f2583a', glow: .75, seg: 48 }); w.disc({ r: 13, pos: [26.4, 29.4, -110], color: '#f9a47c', glow: .6, opacity: .3, seg: 48 });
    [[70, 13, '#5f8580', 1], [88, 20, '#7f9c9c', 2], [106, 27, '#a9aeb2', 3], [126, 38, '#cbb6b4', 4]].forEach(([d, h, c, s]) => { const p = [], ix = [], n = 72; for (let i = 0; i <= n; i++) { const a = -PI * 1.12 + i / n * PI * 1.24 * 1, x = cos(a) * d * 1.15, z = sin(a) * d, y = h * (.42 + .3 * sin(i * .21 * (1 + s * .13) + s * 2) + .16 * sin(i * .57 + s) + .06 * sin(i * 1.31 + s * 3)); p.push(x, -4, z, x, max(1.5, y), z); if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); } } w.mesh({ positions: p, indices: ix, color: c, glow: .3, rough: 1, double: true, flat: true, cast: false }); });
    [[-38, 31, -120, 34, 1.1], [12, 37, -122, 26, .8], [58, 28, -118, 30, 1], [-64, 42, -110, 24, .7], [34, 45, -120, 40, .9]].forEach(([x, y, z, a, b]) => w.sphere({ r: 1, seg: 16, pos: [x, y, z], scale: [a, b, 3], color: '#ffeedd', glow: .5, opacity: .75 }));
    // steingjerde rundt hagen, åpent ved dørene
    const stones = []; for (let i = 0; i < 230; i++) { const a = i / 230 * TAU, k = 21.8 / max(abs(cos(a)), abs(sin(a))) ** .72, x = clamp(cos(a) * k, -22.4, 22.4), z = clamp(sin(a) * k, -22.4, 22.4); if (DOORS.some(d => hypot(d[0] - x, d[1] - z) < 2.6)) continue; stones.push([x, z, 0], [x + .1, z + .05, 1]); }
    const sp = [], si = [], sc = [], I = [[0, 1, 0], [.89, .45, 0], [.28, .45, .85], [-.72, .45, .53], [-.72, .45, -.53], [.28, .45, -.85], [.72, -.45, .53], [-.28, -.45, .85], [-.89, -.45, 0], [-.28, -.45, -.85], [.72, -.45, -.53]], IF = [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 1, 5, 1, 2, 6, 2, 3, 7, 3, 4, 8, 4, 5, 9, 5, 1, 10, 6, 2, 7, 7, 3, 8, 8, 4, 9, 9, 5, 10, 10, 1, 6];
    for (const [x, z, top] of stones) { const s = .2 + R() * .1, a = R() * 3, c = cos(a), d = sin(a), k = sp.length / 3, y = height(x, z) + (top ? .42 : .1) + R() * .05, col = c01(['#a8a394', '#8f9184', '#bdb199', '#7f887c'][floor(R() * 4)]), ox = (R() - .5) * .12, oz = (R() - .5) * .12; for (const v of I) { const q = s * (.82 + .36 * R()), X = v[0] * q * 1.7, Z = v[2] * q * 1.3; sp.push(x + ox + X * c - Z * d, y + v[1] * q, z + oz + X * d + Z * c); sc.push(...col.map(u => u * (.85 + .3 * R()))); } for (const e of IF) si.push(k + e); } w.mesh({ positions: sp, indices: si, colors: sc, rough: 1, flat: true });
    // småblomster i enga
    const mp = [], mi = [], mc = []; for (let i = 0; i < 520; i++) { const g = floor(R() * 13), cx = sin(g * 4.1) * 15 + 1, cz = cos(g * 2.7) * 13 + 3, a = R() * TAU, q = sqrt(R()) * 3.6, x = cx + cos(a) * q, z = cz + sin(a) * q; if (abs(x) > 21 || abs(z) > 21 || pathDist(x, z) < 1.2) continue; const s = .045 + R() * .035, y = height(x, z) + .1 + R() * .12, k = mp.length / 3, col = c01(['#f6efe2', '#ef7f63', '#c3a6de', '#f2c14e'][g % 4]); mp.push(x, y - .015, z); mc.push(...c01('#e9b949')); for (let e = 0; e < 5; e++) { const t = a + e / 5 * TAU; for (const [o, l] of [[-.5, 1], [.5, 1]]) { mp.push(x + cos(t + o) * s * l, y + .012, z + sin(t + o) * s * l); mc.push(...col); } mi.push(k, k + 2 + e * 2, k + 1 + e * 2); } } w.mesh({ positions: mp, indices: mi, colors: mc, rough: 1, double: true, cast: false });
    // tråkkheller
    const sl = w.instances({ shape: 'cyl', count: 44, rough: .95 }); for (let i = 0; i < 44; i++) { const z = 20.6 - i * .98, x = pathX(z) + (i % 2 ? .22 : -.2), s = .5 + R() * .22; sl.at(i, { pos: [x, height(x, z) + .035, z], size: [s, .06, s * (.75 + R() * .3)], rot: [0, R() * 3, 0], color: ['#c7bda8', '#b8b4a4', '#d3c8b2'][i % 3] }); }
    // gress i fire felt; ett felt flyttes i vinden per bilde
    this.S.grass = [0, 1, 2, 3].map(f => { const n = 1150, h = w.instances({ shape: 'blade', count: n, rough: 1, double: true }), g = []; for (let i = 0; i < n; i++) { let x, z, k = 0; do { const pick = R(); if (pick < .3) { x = (R() - .5) * 26; z = 4 + R() * 18; } else if (pick < .72) { z = -16 + R() * 37; x = pathX(z) + (R() < .5 ? -1 : 1) * (1.08 + R() * R() * R() * 5); } else { const b = BUILTIN[(i + f) % BUILTIN.length], a = R() * TAU, q = .25 + R() * 1.3; x = b[1] + cos(a) * q; z = b[2] + sin(a) * q; } } while ((pathDist(x, z) < 1.02 || abs(x) > 22) && k++ < 8); const s = .13 + R() * R() * .32, c = mixc(['#5d7d58', '#74895a', '#959a5f', '#4c6f5b'][i % 4], '#d9c48c', R() * .35); const o = { x, y: height(x, z) - .02, z, s, a: R() * TAU, l: (R() - .5) * .5, p: R() * 2 }; g.push(o); h.at(i, { pos: [x, o.y + s / 2, z], size: [.022 + s * .07, s, .05], rot: [o.l, o.a, 0], color: c }); } return { h, g }; });
    // morgentåke som ligger i søkkene
    this.S.mist = w.points({ count: 34, size: 9, soft: true, opacity: .16 }); const M = this.S.mist; for (let i = 0; i < 34; i++) { const a = R() * TAU, d = 24 + R() * 34; M.data.set([cos(a) * d, height(cos(a) * d, sin(a) * d) + 1.2 + R() * 1.5, -abs(sin(a) * d) - 4], i * 3); M.colors.set([1, .93, .86], i * 3); }
    // skiltet
    const g = w.group({ pos: [-3.7, height(-3.7, 16.9), 16.9], rot: [0, .3, 0] }); for (const x of [-.72, .72]) w.cyl({ r1: .035, r2: .045, h: 1.35, seg: 8, pos: [x, .62, -.05], color: '#7b6650', parent: g }); w.box({ size: [1.75, .56, .05], pos: [0, 1.02, 0], color: '#e9d8b5', rough: .8, parent: g }); w.box({ size: [1.83, .05, .09], pos: [0, 1.32, 0], color: '#7b6650', parent: g });
    w.text({ text: 'Legg noe på jorda. Det vokser.\nTrykk på en blomst, så får du frøet.', size: .068, font: 'serif', color: '#35493c', align: 'center', pos: [0, 1.02, .04], parent: g });
  },
  motherTree(w) {
    const S = this.S, g = { stem: 'mor', habit: 'dendron', leaf: 'lanceolata', s: resample([.5, .5, .1, .4, .8, .3, .6, .7, .2, .5, .9, .4], GEN), c: '#fbe3cf', num: 9999, mel: [{ n: null, b: 1 }] }, P = design(g, true), y = height(...TREE) - .1; const t = Object.create(Plant.prototype); Object.assign(t, P, { big: true }); t.buildWood(); t.pose(1.3); w.mesh({ positions: t.wp, indices: t.wi, colors: t.wc.map((v, i) => v * [.72, .62, .66][i % 3]), rough: 1, pos: [TREE[0], y, TREE[1]] }); w.block({ x: TREE[0], z: TREE[1], r: .7 });
    // blomstene sitter i klaser ytterst på greinene
    const R = rng(12), tips = P.leaves.filter(l => P.r[l.n] < .03), N = 3000, pos = [], ix = []; S.treeCol = new Float32Array(N * 15); S.blooms = []; for (let i = 0; i < N; i++) { const l = tips[floor(i / N * tips.length)], q = [t.cx[l.n] + (R() - .5) * .8, t.cy[l.n] + (R() - .35) * .6, t.cz[l.n] + (R() - .5) * .8], u = unit([R() - .5, R() - .3, R() - .5]), a = unit(cross(u, [.3, .5, .8])), b = cross(u, a), s = .1 + R() * .12, k = i * 5; pos.push(q[0] + u[0] * s * .5, q[1] + u[1] * s * .5, q[2] + u[2] * s * .5); for (let e = 0; e < 4; e++) { const c = cos(e * TAU / 4) * s, d = sin(e * TAU / 4) * s; pos.push(q[0] + a[0] * c + b[0] * d, q[1] + a[1] * c + b[1] * d, q[2] + a[2] * c + b[2] * d); ix.push(k, k + 1 + e, k + 1 + (e + 1) % 4); } S.blooms.push({ y: clamp((q[1] - 2) / 5.5, 0, 1), v: R(), grp: floor(i / N * 40) }); }
    S.tree = w.mesh({ positions: pos, indices: ix, colors: S.treeCol, rough: .9, double: true, pos: [TREE[0], y, TREE[1]] }); S.treeTop = t; S.treeY = y; this.paintTree();
  },
  paintTree() { const S = this.S; S.blooms.forEach((b, i) => { const own = S.pal[b.grp * 17 % 40], c = c01(own ? mixc(own, '#fff3e6', .12 + .3 * b.v) : mixc('#f3b7a4', '#fff1e2', .15 + .75 * b.v)), l = .74 + .3 * b.y; for (let e = 0; e < 5; e++) for (let k = 0; k < 3; k++) S.treeCol[i * 15 + e * 3 + k] = clamp(c[k] * l * (e ? 1 : .88), 0, 1); }); if (S.tree) { S.tree.colors.set(S.treeCol); S.tree.touch('colors'); } },
  dropPetal(w, p, i, start) { const S = this.S, t = S.treeTop, n = floor(w.random() * t.N * .7 + t.N * .3), c = S.pal.length && w.random() < .5 ? S.pal[floor(w.random() * S.pal.length)] : '#fbe0cf'; p.x = TREE[0] + t.cx[n]; p.y = S.treeY + t.cy[n]; p.z = TREE[1] + t.cz[n]; p.v = .32 + w.random() * .3; p.s = .05 + w.random() * .05; if (start) { const q = w.random() * 7; p.x -= q * .9; p.y -= q * p.v; p.z += q * .5; } S.petals.at(i, { color: c }); },
  plant(w, g, x, z, o = {}) {
    const S = this.S, p = new Plant(w, g, x, z, { ...o, onPick: (pl, at) => this.pick(w, pl, at) }); S.plants.push(p);
    const alive = S.plants.filter(q => !q.wilt); if (alive.length > MAX) (alive.find(q => !q.saved) || alive[0]).wilt = .001; return p;
  },
  spot(x, z) { // nærmeste ledige plass i jorda
    const S = this.S, free = (a, b) => abs(a) < 20.5 && abs(b) < 20.5 && pathDist(a, b) > 1.5 && DOORS.every(d => hypot(d[0] - a, d[1] - b) > 4.2) && hypot(a - TREE[0], b - TREE[1]) > 1.8 && hypot(a + 3.7, b - 16.9) > 1.7 && S.plants.every(p => p.wilt || hypot(p.x - a, p.z - b) > 1.75);
    x = Number.isFinite(x) ? clamp(x, -20, 20) : 0; z = Number.isFinite(z) ? clamp(z, -20, 20) : 6; for (let i = 0; i < 700; i++) { const a = i * 2.39996, r = .28 * sqrt(i) * 1.4, q = [x + cos(a) * r, z + sin(a) * r]; if (free(...q)) return q; } return [x, z];
  },
  receive(w, thing, at) {
    const S = this.S, g = genesOf(thing), [x, z] = this.spot(at && at[0], at && at[2]), p = this.plant(w, g, x, z, { saved: true }); p.source = thing.id; w.unthing(thing); S.pal.push(g.c); if (S.pal.length > 40) S.pal.shift(); this.paintTree();
    w.play([{ n: 43, b: 1 }], { wave: 'marimba', gain: .16, bpm: 80, pos: [x, .2, z] }); w.say(`${thing.name} spirer: ${p.name}`); this.store(w);
  },
  store(w) { const S = this.S; w.save({ plants: S.plants.filter(p => p.saved && !p.wilt).slice(-MAX).map(p => ({ g: p.g, x: +p.x.toFixed(2), z: +p.z.toFixed(2) })), pal: S.pal }); },
  pick(w, pl, at) {
    const S = this.S; if (pl.wilt) return; if (pl.age < 1) { w.say('Den vokser fortsatt. Vent litt.'); return; }
    let best = 0, bd = 1e9; for (let i = 0; i < pl.flowers.length; i++) { const q = pl.flowerPos(i), d = Array.isArray(at) ? hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]) : i; if (d < bd) { bd = d; best = i; } }
    const father = pl.pollen && S.plants.includes(pl.pollen) && pl.pollen !== pl ? pl.pollen : null, g = breed(pl, father, best, w.random), q = pl.flowerPos(best), name = speciesName(g), dx = w.player.x - q[0], dz = w.player.z - q[2], d = hypot(dx, dz) || 1;
    const t = w.thing({ name, facets: { series: g.s, color: g.c, text: name, number: g.num, melody: g.mel, shape: flowerShape(pl) }, pos: [q[0] + dx / d * .45, clamp(q[1], .5, 1.9), q[2] + dz / d * .45] });
    S.seeds.push(t); if (S.seeds.length > 16) { const k = S.seeds.findIndex(s => !w.held || w.held.id !== s.id); w.unthing(S.seeds.splice(k, 1)[0]); }
    pl.flowers[best].g = 0; pl.flowers[best].re = 1; pl.pollen = null; w.play(g.mel.slice(0, 4), { wave: 'bell', gain: .14, bpm: 132, pos: q }); w.say(father ? `Frø av ${pl.name}, krysset med ${father.name}` : `Frø av ${pl.name}`);
  },
  update(w, t, dt) {
    const S = this.S; if (!S) return; S.tick++; const gust = (x, z) => .28 + .72 * pow(.5 + .5 * sin(t * .55 - x * .13 + z * .06), 2) * (.65 + .35 * sin(t * .23 + 1)); const P = w.player;
    for (let i = S.plants.length - 1; i >= 0; i--) {
      const p = S.plants[i], wind = gust(p.x, p.z); p.sway(t, wind);
      if (p.wilt) { p.wilt += dt / 3.5; const q = min(1, p.wilt); p.group.set({ scale: [1 - .35 * q, max(.02, 1 - q), 1 - .35 * q] }); p.fol.color(mixc('#ffffff', '#a5845a', q)); if (q >= 1) { p.remove(); S.plants.splice(i, 1); } continue; }
      if (p.age >= 1.3 && p.young) { p.young = 0; p.settle(); }
      if (p.age < 1.3) { p.young = 1; p.age = min(1.3, p.age + dt / 8.5 * (p.age < .8 ? 1.05 : .8)); p.pose(p.age); p.wood.touch('positions'); p.flutter(t, wind); p.fol.touch('positions'); for (const f of p.flowers) if (!f.sung && p.age > f.t + .03) { f.sung = true; if (f.note !== null && t - S.chime > .11) { S.chime = t; w.play([{ n: clamp(f.note + (f.note < 60 ? 12 : 0), 48, 88), b: f.b }], { wave: 'bell', gain: .13, bpm: 100, pos: [p.x, p.y + 1, p.z] }); } } continue; }
      for (const f of p.flowers) if (f.re) { f.g = min(1, f.g + dt / 6); if (f.g >= 1) f.re = 0; } // blomsten springer ut igjen
      const near = (p.x - P.x) ** 2 + (p.z - P.z) ** 2 < 60 ? 2 : 4; if ((S.tick + i) % near === 0) { p.flutter(t, wind); p.fol.touch('positions'); }
    }
    { const f = S.grass[S.tick & 3], d = f.h.data, g = f.g; for (let i = 0; i < g.length; i++) { const o = g[i], k = i * 12, q = gust(o.x, o.z); d[k + 6] = o.l + q * .3 * cos(o.a) + sin(t * 2.3 + o.p) * .05; d[k + 8] = -q * .34 + sin(t * 2 + o.p) * .05; d[k] = o.x - sin(d[k + 8]) * o.s * .5; } f.h.touch(); }
    S.pd.forEach((p, i) => { const q = gust(p.x, p.z); p.y -= p.v * dt; p.x -= dt * (.35 + q * 1.1); p.z += dt * (.2 + .5 * sin(t * .8 + p.ph)); const gy = p.x > -24 ? height(p.x, p.z) + .02 : 0; if (p.y < gy) { p.y = gy; p.rest = (p.rest || 0) + dt; if (p.rest > 2.5) { p.rest = 0; this.dropPetal(w, p, i); } } S.petals.at(i, { pos: [p.x, p.y, p.z], size: [p.s, p.s * .7, p.s], rot: p.rest ? [-1.57, 0, p.ph] : [t * 1.6 + p.ph, p.ph, t * 1.1] }); });
    this.fly(w, t, dt); if (S.tick % 2) { const d = S.dust.data; for (let i = 0; i < 90; i++) { d[i * 3] -= dt * .5; d[i * 3 + 1] += sin(t * .7 + i) * .003; if (d[i * 3] < -16) d[i * 3] = 16; } S.dust.touch(); } if (S.tick % 6 === 0) { const d = S.mist.data; for (let i = 0; i < 34; i++) { d[i * 3] -= .004 + .003 * (i % 3); if (d[i * 3] < -60) d[i * 3] = 60; } S.mist.touch(); }
    if (P.inside && (S.bird -= dt) < 0) { S.bird = 7 + w.random() * 11; const b = 86 + floor(w.random() * 5) * 2, a = w.random() * TAU; w.play(Array.from({ length: 2 + floor(w.random() * 3) }, (_, i) => ({ n: b + [0, 3, 0, 5][i], b: .22 })), { wave: 'sine', gain: .022, bpm: 150, pos: [cos(a) * 14, 4, sin(a) * 14] }); }
  },
  fly(w, t, dt) {
    const S = this.S, live = S.plants.filter(p => p.age >= 1.3 && !p.wilt); S.bees.forEach((b, i) => {
      if (b.k >= 1) { b.wait -= dt; if (b.wait <= 0 && live.length) { const stay = b.pl && live.includes(b.pl) && w.random() < .55, pl = stay ? b.pl : live[floor(w.random() * live.length)]; if (b.pl && pl !== b.pl && live.includes(b.pl)) pl.pollen = b.pl; b.pl = pl; b.f = floor(w.random() * pl.flowers.length); b.from = [...b.pos]; b.to = pl.flowerPos(b.f); b.to[1] += .07; b.k = 0; b.dur = .8 + hypot(b.to[0] - b.from[0], b.to[2] - b.from[2]) / 2.2; } }
      else b.k = min(1, b.k + dt / b.dur); if (b.k >= 1 && b.wait <= 0) b.wait = 1.4 + w.random() * 3;
      const k = smooth(0, 1, b.k), wob = b.k < 1 ? .16 : .02; b.pos = [mix(b.from[0], b.to[0], k) + sin(t * 5 + b.ph) * wob, mix(b.from[1], b.to[1], k) + sin(k * PI) * .6 + sin(t * 7 + b.ph) * wob * .6, mix(b.from[2], b.to[2], k) + cos(t * 4.3 + b.ph) * wob]; const a = atan2(b.to[0] - b.from[0], b.to[2] - b.from[2]), s = sin(a), c = cos(a), [x, y, z] = b.pos; S.beeMesh.at(i * 3, { pos: [x, y, z], size: [.055, .05, .085], rot: [0, a, 0], color: '#dba032' }); S.beeMesh.at(i * 3 + 1, { pos: [x + s * .045, y + .006, z + c * .045], size: .04, color: '#4a3524' }); S.beeMesh.at(i * 3 + 2, { pos: [x, y + .035, z], size: [.13, .012 + .02 * abs(sin(t * 60 + i)), .045], rot: [0, a, 0], color: '#f6f1e4' });
    });
  },
});
