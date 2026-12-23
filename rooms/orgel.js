// Orgelet. En lys, høy hall rundt ett instrument. Pipene har ekte lengder: L = 343 / (2 · f), tegnet i større skala.
// Legg fra deg en ting: melodien dens får bass og følge, flyr fra stativet til pipene og klinger der den treffer.
const { sin, cos, abs, hypot, min, max, floor, PI, pow, exp, ceil, round, sqrt } = Math;
const TAU = PI * 2, W = 22, H = 15, D = 25, LO = 36, HI = 96, SCALE = 3.6, RAD = 8.6, ZC = -3, LOOK = 2;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hz = n => 440 * pow(2, (n - 69) / 12), arc = (a, r = RAD) => [sin(a) * r, ZC - cos(a) * r];
const mixc = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)); };
const base = a => mix(3.25, 1.1, smooth(.12, 1.02, abs(a))) * (1 - smooth(1.04, 1.5, abs(a)));
const REG = [ // overtoner 1–5 i hvert register. Vinduene viser dem som stående bølger.
  { label: 'Orgel', wave: 'organ', gain: .5, over: [.6, .32, .14, .1, .03], hold: true },
  { label: 'Klokker', wave: 'bell', gain: .62, over: [.7, .05, .28, 0, .1] },
  { label: 'Strenger', wave: 'pluck', gain: .8, over: [.8, .25, .19, 0, .04] },
  { label: 'Marimba', wave: 'marimba', gain: .95, over: [.9, 0, 0, .24, 0] },
];
const GLASS = [['#f6c62f', '#2f7f5f'], ['#2a5cb8', '#f6c62f'], ['#57a773', '#f3ead2'], ['#f6c62f', '#2a5cb8'], ['#2f7f5f', '#7fb4e0']];

// ---------- musikk ----------
const MODE = [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10]], pc = n => ((n % 12) + 12) % 12, CONS = new Set([0, 3, 4, 5, 7, 8, 9]);
function clean(mel, lo, hi) { // hold tonene i et behagelig leie og på et rolig rutenett
  const o = []; let t = 0; for (const x of mel) { if (o.length > 46 || t > 40) break; const b = clamp(round((x.b || .5) * 4) / 4, .25, 3); if (x.n !== null && Number.isFinite(x.n)) { let n = round(x.n); while (n < lo) n += 12; while (n > hi) n -= 12; o.push({ t, n, b }); } t += b; }
  if (!o.length) { o.push({ t: 0, n: 67, b: 1 }); t = max(t, 2); } return { ev: o, len: t };
}
function keyOf(ev) { const w = new Array(12).fill(0); ev.forEach((e, i) => { w[pc(e.n)] += e.b * (i === 0 || i === ev.length - 1 ? 1.6 : 1); }); let best = [0, 0], bs = -1e9; for (let r = 0; r < 12; r++) for (const m of [0, 1]) { let s = .5 * w[r] + .25 * w[(r + 7) % 12]; for (let k = 0; k < 12; k++) s += w[(r + k) % 12] * (MODE[m].includes(k) ? 1 : -1.3); if (s > bs) { bs = s; best = [r, m]; } } return { root: best[0], mode: best[1] }; }
const inKey = (n, k) => MODE[k.mode].includes(pc(n - k.root)), snap = (n, k) => inKey(n, k) ? n : inKey(n - 1, k) ? n - 1 : n + 1;
function chordAt(ev, k, a, b, edge) { // velg treklangen i tonearten som passer best til tonene i takten
  const w = new Array(12).fill(0); for (const e of ev) { const o = min(b, e.t + e.b) - max(a, e.t); if (o > 0) w[pc(e.n)] += o; } let best = 0, bs = -1; for (const d of [0, 3, 4, 5, 1]) { const tri = [0, 2, 4].map(i => pc(k.root + MODE[k.mode][(d + i) % 7])), s = w[tri[0]] * 1.15 + w[tri[1]] + w[tri[2]] + (d === 0 ? .15 + edge : 0) - (d === 1 ? .1 : 0); if (s > bs) { bs = s; best = tri; } } return best;
}
const near = (p, lo) => { let n = lo; while (pc(n) !== p) n++; return n; };
function compose(A, B, canon, reg) {
  const a = clean(A.as('melody'), canon ? 64 : 60, canon ? 88 : 84), key = keyOf(a.ev); for (const e of a.ev) e.n = snap(e.n, key); let voices = [a], b = null; if (canon) { b = clean((B || A).as('melody'), 52, 76); for (const e of b.ev) e.n = snap(e.n, key); }
  const LB = max(8, ceil(max(a.len, b ? b.len : 0) / 4) * 4), ev = []; const fill = (v, voice, off) => { const L = max(1, ceil(v.len / 2) * 2); for (let s = 0; s < LB; s += L) for (const e of v.ev) if (s + e.t < LB - .01) ev.push({ t: (s + e.t + off) % LB, n: e.n, b: e.b, v: voice ? .72 : .85, voice, late: s + e.t + off >= LB }); }; fill(a, 0, 0); const lead = ev.slice();
  if (b) { const k = ev.length; fill(b, 1, 4); for (const e of ev.slice(k)) { const o = lead.find(q => q.t <= e.t + .01 && q.t + q.b > e.t + .01); if (!o || CONS.has(abs(o.n - e.n) % 12)) continue; for (const d of [-1, 1, -2, 2, -3, 3, -4, 4]) if (inKey(e.n + d, key) && CONS.has(abs(o.n - e.n - d) % 12)) { e.n += d; break; } } }
  const top = ev.slice(); for (let t = 0; t < LB; t += 2) { const c = chordAt(top, key, t, t + 2, t === 0 || t >= LB - 2 ? .6 : 0); ev.push({ t, n: near(c[0], LO), b: 2, v: .8, voice: 2 }); const x = near(c[1], 50), y = near(c[2], 53); if (REG[reg].hold) ev.push({ t, n: x, b: 2, v: .2, voice: 3 }, { t, n: y, b: 2, v: .2, voice: 3 }); else ev.push({ t: t + .5, n: y, b: .5, v: .3, voice: 3 }, { t: t + 1, n: x + 12, b: .5, v: .26, voice: 3 }, { t: t + 1.5, n: y, b: .5, v: .24, voice: 3 }); }
  ev.sort((p, q) => p.t - q.t); return { ev, LB, key, lead: top };
}
const PRELUDE = { name: 'Forspill (eksempel)', facets: { color: '#e9a21f', melody: [[67, 1], [71, .5], [74, .5], [79, 1.5], [78, .5], [76, 1], [74, .5], [71, .5], [72, 1.5], [null, .5]].map(([n, b]) => ({ n, b })) } };

room({
  id: 'orgel', name: 'Orgelet', about: 'Legg fra deg noe, så spiller orgelet det.', size: [W, H, D], accent: '#2450a8',
  setup(w) {
    const o = w.saved || {}; const S = this.S = { reg: clamp(o.reg | 0, 0, 3), bpm: clamp(o.bpm || 88, 50, 150), canon: !!o.canon, slots: [null, null], turn: 0, score: null, pos: 0, next: 0, laps: 2, playing: false, ring: 0, act: 0, greeted: false, info: 0, tick: 0 };
    w.env({ sky: ['#9cc4e4', '#fdf3dc'], ambient: ['#eef4ff', .86], sun: { dir: [-.62, .85, .5], color: '#fff1d8', intensity: 1.1 }, floor: { kind: 'stone', color: '#cfcabd' }, walls: { kind: 'plaster', color: '#f2f3f0' }, ceiling: null });
    this.hall(w); this.organ(w); this.windows(w); this.desk(w);
    // notene som flyr, og lydbølgene som går ut i rommet
    S.fly = w.instances({ shape: 'sphere', count: 200, rough: .5, color: '#ffffff' }); for (let i = 0; i < 200; i++) S.fly.at(i, { pos: [0, -5, 0], size: 0 });
    S.rings = Array.from({ length: 12 }, () => ({ h: w.torus({ r: 1, tube: .011, seg: 72, color: '#f6c62f', glow: .5, opacity: 0, visible: false }), k: 1 }));
    S.dust = w.points({ count: 110, size: .045, soft: true, add: true }); for (let i = 0; i < 110; i++) { S.dust.data.set([(w.random() - .5) * 19, .5 + w.random() * 11, -9 + w.random() * 21], i * 3); S.dust.colors.set([.3, .25, .13], i * 3); }
  },
  hall(w) {
    // hvelvet
    const p = [], ix = [], n = 28, y0 = 11.2; for (let j = 0; j < 2; j++) for (let i = 0; i <= n; i++) { const a = PI - i / n * PI; p.push(cos(a) * (W / 2 + .02), y0 + sin(a) * (H - y0 - .04), (j ? 1 : -1) * D / 2); } for (let i = 0; i < n; i++) ix.push(i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1); w.mesh({ positions: p, indices: ix, color: '#f7f8f6', rough: 1, double: true, cast: false });
    for (let k = 0; k < 7; k++) { const z = -D / 2 + 1.1 + k * 3.8, pts = Array.from({ length: 17 }, (_, i) => { const a = PI - i / 16 * PI; return [cos(a) * (W / 2 - .08), y0 + sin(a) * (H - y0 - .15), z]; }); w.tube({ points: pts, r: .12, color: '#ffffff', cast: false }); for (const s of [-1, 1]) if (abs(z) > 1.4) w.box({ size: [.3, y0, .34], pos: [s * (W / 2 - .13), y0 / 2, z], color: '#fbfbf8', cast: false }); else w.box({ size: [.3, y0 - 3, .34], pos: [s * (W / 2 - .13), y0 / 2 + 1.5, z], color: '#fbfbf8', cast: false }); }
    // benker i svake buer mot orgelet
    for (const s of [-1, 1]) for (let r = 0; r < 2; r++) { const q = [], id = [], R = 7.9 + r * 2.1, a0 = .27 - r * .035, a1 = .68 - r * .06, m = 12; for (let i = 0; i <= m; i++) { const a = mix(a0, a1, i / m) * s; for (const [rr, y] of [[R - .22, .4], [R - .22, .47], [R + .22, .47], [R + .22, .4]]) q.push(sin(a) * rr, y, ZC + cos(a) * rr); if (i) for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, A = (i - 1) * 4; id.push(A + e, A + f, A + 4 + e, A + f, A + 4 + f, A + 4 + e); } } w.mesh({ positions: q, indices: id, color: '#d9a566', rough: .7, double: true, flat: true }); for (const a of [a0 + .05, a1 - .05]) { const x = sin(a * s) * R, z = ZC + cos(a * s) * R; w.box({ size: [.08, .4, .36], pos: [x, .2, z], rot: [0, a * s, 0], color: '#2450a8' }); } for (const f of [.2, .5, .8]) { const a = mix(a0, a1, f) * s; w.block({ x: sin(a) * R, z: ZC + cos(a) * R, r: .5 }); } }
    // buer felt ned i gulvet: bølgefronter med mål 1 : 2 : 3 : 4
    [1, 2, 3, 4].forEach((k, i) => { const r0 = 2.35 * k - .05, r1 = r0 + .1, q = [], id = []; for (let j = 0; j <= 60; j++) { const a = mix(-1.35, 1.35, j / 60); q.push(sin(a) * r0, .03, ZC + cos(a) * r0, sin(a) * r1, .03, ZC + cos(a) * r1); if (j) id.push(j * 2 - 2, j * 2 - 1, j * 2, j * 2 - 1, j * 2 + 1, j * 2); } w.mesh({ positions: q, indices: id, color: ['#2450a8', '#e9b11f', '#2f7f5f', '#d9a566'][i], rough: .9, double: true, cast: false }); });
  },
  organ(w) {
    const S = this.S; S.pipes = []; const step = [0, 0], shields = { p: [], i: [] };
    for (let n = LO; n <= HI; n++) { // annenhver tone til venstre og høyre, slik orgelbyggere gjør
      const side = (n - LO) % 2, L = 343 / (2 * hz(n)) * SCALE, d = max(.075, .6 * pow(2, -(n - LO) / 17)), gap = d * 1.16 + .035, s = step[side] + gap / 2 + (step[side] ? 0 : .02); step[side] += gap; const a = (side ? 1 : -1) * s / RAD, [x, z] = arc(a), y = base(a), f = .22 + .35 * d + .05 * L, r = d / 2;
      const h = w.lathe({ points: [[r * .2, 0], [r * .32, .02], [r, f], [r, f + L], [r * .93, f + L], [r * .9, f + L - r]], seg: d > .25 ? 26 : 14, pos: [x, y, z], color: n % 12 === 0 ? '#efc873' : '#e4e7ea', metal: .82, rough: .24 });
      const out = [-sin(a), cos(a)], mh = r * .5, slot = w.box({ size: [r * 1.15, mh, r * .3], pos: [x + out[0] * r * .92, y + f + mh * .6, z + out[1] * r * .92], rot: [0, -a, 0], color: '#3a2f28', glow: .02, glowColor: '#ffcf6a' });
      const k = shields.p.length / 3, sh = r * 2.7, tx = cos(a), tz = sin(a), q = (u, v, e) => shields.p.push(x + out[0] * e + tx * u, y + f + v, z + out[1] * e + tz * u); const e0 = r * 1.03; q(-r * .62, mh * 1.15, e0 * .8); q(0, mh * 1.15, e0 * 1.02); q(r * .62, mh * 1.15, e0 * .8); q(-r * .5, sh * .6, e0 * .88); q(0, sh * .6, e0 * 1.03); q(r * .5, sh * .6, e0 * .88); q(0, sh, e0 * 1.01); shields.i.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4, k + 3, k + 4, k + 6, k + 4, k + 5, k + 6);
      const P = { n, h, slot, L, a, r, d, mouth: [x + out[0] * r * 1.2, y + f + mh, z + out[1] * r * 1.2], out, top: y + f + L, lv: 0, until: -1, col: '#ffc94f', shown: -1 }; S.pipes.push(P); h.onClick(() => this.tap(w, P));
    }
    w.mesh({ positions: shields.p, indices: shields.i, color: '#e3b04b', metal: .7, rough: .3, double: true, cast: false });
    // den blå vingen som bærer pipene
    const q = [], id = [], M = 16, N = 96; for (let i = 0; i <= N; i++) { const a = mix(-1.5, 1.5, i / N), y = base(a), th = mix(.62, .2, smooth(.1, 1.45, abs(a))), wd = mix(.5, .16, smooth(.3, 1.5, abs(a))); for (let e = 0; e < M; e++) { const f = e / M * TAU, rr = RAD + cos(f) * wd - .02, [x, z] = arc(a, rr); q.push(x, max(.01, y - th / 2 + .03 + clamp(sin(f) * 1.35, -1, 1) * th / 2), z); if (i) { const A = (i - 1) * M, g = (e + 1) % M; id.push(A + e, A + M + e, A + g, A + g, A + M + e, A + M + g); } } } w.mesh({ positions: q, indices: id, color: '#2450a8', rough: .38, double: true });
    for (const a of [.2, .42, .66, .9]) for (const s of [-1, 1]) { const [x, z] = arc(a * s), y = base(a) - .4; w.cyl({ r: .05, h: y, seg: 12, pos: [x, y / 2, z], color: '#e3b04b', metal: .7, rough: .3 }); w.block({ x, z, r: .22 }); }
    // den gule silhuetten på bakveggen følger pipetoppene
    const tops = []; for (let i = 0; i <= 80; i++) { const x = mix(-10.2, 10.2, i / 80); let y = 0; for (const p of S.pipes) { const dx = abs(sin(p.a) * RAD * 1.09 - x); y = max(y, p.top + 1 - dx * dx * 7); } tops.push([x, y]); } for (let k = 0; k < 14; k++) for (let i = 1; i < 80; i++) if (i !== 40) tops[i][1] = max(tops[i][1], (tops[i - 1][1] + tops[i + 1][1]) / 2);
    const bp = [], bi = []; tops.forEach(([x, y], i) => { const x2 = x; bp.push(x2, 0, -D / 2 + .035, x2, max(.2, y), -D / 2 + .035); if (i) bi.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1); }); w.mesh({ positions: bp, indices: bi, color: '#f8cf3d', rough: 1, double: true, cast: false });
    S.info3 = w.text({ text: 'A4', size: .15, font: 'serif', color: '#1c3a78', pos: [0, -3, 0], opacity: 0 });
  },
  windows(w) { // vindu k viser overtone k: grensen mellom fargene er bølgen sin(kπy/L). Rutene står på skrå, så de lyser mot døra.
    const S = this.S; S.win = []; const y0 = 3.3, y1 = 11, n = 44; for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const zc = 6.55 - k * 3.8, A = [s * (W / 2 - .06), zc + 1.05], B = [s * (W / 2 - 1.45), zc - 1.05], at = u => [mix(A[0], B[0], u * .5 + .5), mix(A[1], B[1], u * .5 + .5)], cols = GLASS[s > 0 ? k : 4 - k];
      const strip = (color, o) => { const ix = []; for (let i = 1; i <= n; i++) ix.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1); return w.mesh({ positions: new Float32Array((n + 1) * 6).map((_, i) => i % 7 * .01), indices: ix, color, double: true, cast: false, ...o }); }; const Q = { k: k + 1, s, at, n, y0, y1, amp: .3, a: strip(cols[0], { glow: .5 }), b: strip(cols[1], { glow: .5 }) };
      const mid = at(0), ry = Math.atan2(A[0] - B[0], A[1] - B[1]) + PI / 2; for (const u of [-1.03, 1.03]) { const q = at(u); w.box({ size: [.13, y1 - y0 + .24, .16], pos: [q[0], (y0 + y1) / 2, q[1]], rot: [0, ry, 0], color: '#ffffff', cast: false }); } for (const y of [y0 - .06, y1 + .06]) w.box({ size: [2.66, .12, .2], pos: [mid[0], y, mid[1]], rot: [0, ry, 0], color: '#ffffff', cast: false });
      w.box({ size: [1.4, y1 - y0 + .24, .12], pos: [s * (W / 2 - .7), (y0 + y1) / 2, B[1] - .05], color: '#f7f8f6', cast: false }); for (const y of [y0 - .1, y1 + .1]) { const e = .001; w.mesh({ positions: [A[0], y, A[1], B[0], y, B[1], A[0] + s * e, y, B[1]], indices: [0, 1, 2], color: '#f7f8f6', double: true, cast: false }); }
      if (s < 0) { Q.pa = strip(cols[0], { glow: .25, opacity: .36 }); Q.pb = strip(cols[1], { glow: .25, opacity: .36 }); } S.win.push(Q); }
    this.wave(w, 0);
  },
  wave(w, t) {
    const S = this.S, over = REG[S.reg].over; for (const q of S.win) { const want = .2 + (.14 + 1.3 * S.act) * over[q.k - 1]; q.amp += (want - q.amp) * .08; const A = min(.86, q.amp) * cos(t * (1.1 + q.k * .55) + q.k * 1.3 + (q.s > 0 ? .7 : 0)) * (.6 + .4 * S.act) + .05, pa = q.a.positions, pb = q.b.positions, e0 = q.at(-1), e1 = q.at(1); for (let i = 0; i <= q.n; i++) { const u = i / q.n, y = mix(q.y0, q.y1, u), m = q.at(A * sin(q.k * PI * u)), k = i * 6; pa[k] = e0[0]; pa[k + 1] = y; pa[k + 2] = e0[1]; pa[k + 3] = m[0]; pa[k + 4] = y; pa[k + 5] = m[1]; pb[k] = m[0]; pb[k + 1] = y; pb[k + 2] = m[1]; pb[k + 3] = e1[0]; pb[k + 4] = y; pb[k + 5] = e1[1]; if (q.pa) { const dx = y * .73, dz = -y * .22 + .9, h = .034 + .002 * q.k, c = q.pa.positions, d = q.pb.positions; c[k] = e0[0] + dx; c[k + 1] = h; c[k + 2] = e0[1] + dz; c[k + 3] = m[0] + dx; c[k + 4] = h; c[k + 5] = m[1] + dz; d[k] = m[0] + dx; d[k + 1] = h; d[k + 2] = m[1] + dz; d[k + 3] = e1[0] + dx; d[k + 4] = h; d[k + 5] = e1[1] + dz; } } for (const h of [q.a, q.b, q.pa, q.pb]) if (h) h.touch('positions'); }
  },
  desk(w) {
    const S = this.S, g = w.group({ pos: [0, 0, .1] }); S.desk = g; const q = [], id = [], N = 24; for (let i = 0; i <= N; i++) { const x = mix(-2.75, 2.75, i / N), z = -.035 * x * x; for (const [dz, y] of [[-.3, 0], [-.42, 1.32], [-.34, 1.36], [-.02, .86], [-.06, .8], [-.18, 0]]) q.push(x, y, z + dz); if (i) for (let e = 0; e < 6; e++) { const A = (i - 1) * 6, f = (e + 1) % 6; id.push(A + e, A + 6 + e, A + f, A + f, A + 6 + e, A + 6 + f); } } for (const c of [0, N * 6]) id.push(c, c + 1, c + 5, c + 1, c + 4, c + 5, c + 1, c + 2, c + 3, c + 1, c + 3, c + 4); w.mesh({ positions: q, indices: id, color: '#fbf3e0', rough: .6, double: true, parent: g }); w.block({ min: [-2.8, -.65], max: [2.8, .3] });
    const T = [-.57, 0, 0], at = x => [x, 1.13, -.035 * x * x - .17]; S.rb = REG.map((r, i) => w.button({ label: r.label, pos: at(-2.36 + i * .66), rot: T, color: '#2450a8', parent: g, onClick: () => { S.reg = i; this.recompose(w); this.lights(); this.keep(w); this.chirp(w); } }));
    w.slider({ label: 'Tempo', min: 50, max: 150, value: S.bpm, step: 1, width: .8, pos: at(.52), rot: T, color: '#e9a21f', parent: g, onChange: v => { S.bpm = clamp(+v || 88, 50, 150); this.keep(w); } });
    S.cb = w.button({ label: 'Kanon', pos: at(1.3), rot: T, color: '#2f7f5f', parent: g, onClick: () => { S.canon = !S.canon; this.recompose(w); this.lights(); this.keep(w); w.say(S.canon ? (S.slots[1] ? 'To stemmer. Den andre kommer inn fire slag etter.' : 'Melodien følger etter seg selv. Legg fra deg en ting til for to stemmer.') : 'Én stemme.'); if (!S.playing) this.start(w); } });
    S.pb = w.button({ label: 'Spill', pos: at(1.86), rot: T, color: '#e9a21f', parent: g, onClick: () => { if (S.playing) { S.playing = false; this.lights(); } else this.start(w); } });
    w.button({ label: 'Ta med', pos: at(2.42), rot: T, color: '#d8573a', parent: g, onClick: () => this.take(w) });
    w.text({ text: 'Legg fra deg noe, så spiller orgelet det.', size: .125, font: 'serif', color: '#1c3a78', pos: [0, .55, -.05], rot: [-.07, 0, 0], parent: g }); w.text({ text: 'Pipelengde = 343 / (2 · frekvensen). Tegnet 3,6 ganger større.', size: .058, font: 'serif', color: '#6d6350', pos: [0, .36, -.075], rot: [-.07, 0, 0], parent: g });
    // to stativ, ett for hver stemme
    S.stand = [-3.7, 3.7].map((x, i) => { const z = -.6; w.lathe({ points: [[.34, 0], [.33, .05], [.1, .16], [.06, .5], [.07, .8], [.2, .93], [.27, .98], [.26, 1.02], [0, 1.0]], seg: 32, pos: [x, 0, z], color: '#fbf3e0', rough: .5 }); w.torus({ r: .27, tube: .018, pos: [x, 1, z], rot: [PI / 2, 0, 0], color: i ? '#2f7f5f' : '#e9a21f', metal: .3, rough: .4 }); w.block({ x, z, r: .4 }); return [x, 1.62, z]; });
    this.lights();
  },
  lights() { const S = this.S; S.rb.forEach((b, i) => b.set({ color: i === S.reg ? '#f6c62f' : '#2450a8', glow: i === S.reg ? .55 : .05 })); S.cb.set({ color: S.canon ? '#8fd694' : '#2f7f5f', glow: S.canon ? .5 : .05 }); S.pb.set({ label: S.playing ? 'Stopp' : 'Spill' }); },
  keep(w) { const S = this.S; w.save({ reg: S.reg, bpm: S.bpm, canon: S.canon }); },
  chirp(w) { if (this.S.playing) return; [55, 62, 67].forEach((n, i) => this.strike(w, this.pipe(n), i ? .35 : .5, 1.2, '#ffc94f', i * .09)); },
  pipe(n) { while (n < LO) n += 12; while (n > HI) n -= 12; return this.S.pipes[round(n) - LO]; },
  tap(w, P) { const S = this.S, f = hz(P.n); this.strike(w, P, .85, 1.1, '#ffc94f', 0, true); const y = P.top < 4.2 ? P.top + .22 : P.mouth[1] + P.r * 3.2 + .3; S.info3.set({ text: `${NAMES[P.n % 12]}${floor(P.n / 12) - 1}  ·  ${round(f)} Hz  ·  ${fmt(+(P.L / SCALE).toPrecision(3))} m`, pos: [P.mouth[0] + P.out[0] * .25, y, P.mouth[2] + P.out[1] * .25], rot: [0, -P.a, 0], opacity: 1 }); S.info = 2.6; },
  /** Slå an en pipe: lyd, lys og en bølge ut i rommet. sec er hvor lenge den klinger. */
  strike(w, P, v, sec, col, delay = 0, ring = false) {
    const S = this.S, r = REG[S.reg], low = P.n < 48; w.play([{ n: P.n, b: 1, v }], { wave: r.wave === 'pluck' && low ? 'bass' : r.wave, bpm: clamp(60 / max(.15, sec), 30, 400), gain: r.gain * (low ? .85 : 1), delay, pos: P.mouth }); P.until = w.t + delay + sec * (r.hold ? .95 : .5); P.from = w.t + delay; P.col = col; P.force = max(.25, v);
    if (ring || v > .6) { const q = S.rings[S.ring++ % S.rings.length]; q.k = -delay / 2.8; q.P = P; q.v = v; q.h.set({ pos: P.mouth, rot: [0, -P.a, 0], color: mixc(col, '#fff2c4', .25), visible: false }); }
  },
  receive(w, thing) {
    const S = this.S, i = S.canon && S.slots[0] ? (S.turn = 1 - S.turn, S.turn ? 1 : 0) : 0; if (!S.canon) { S.turn = 0; if (S.slots[1]) { w.unthing(S.slots[1]); S.slots[1] = null; } } const old = S.slots[i]; if (old && old.id !== thing.id) w.unthing(old); if (S.slots[1 - i] && S.slots[1 - i].id === thing.id) S.slots[1 - i] = null;
    S.slots[i] = w.thing({ id: thing.id, name: thing.name, facets: thing.facets, from: thing, pos: S.stand[i] }); w.say(i ? `«${thing.name}» er andre stemme` : `Orgelet spiller «${thing.name}»`); this.start(w);
  },
  recompose(w) { const S = this.S; if (!S.score) return; const [a, b] = S.slots, f = S.pos / S.score.LB; S.score = compose(a || b || S.pre, a ? b : null, S.canon, S.reg); if (S.playing) { S.pos = S.pos < 0 ? S.pos : f * S.score.LB; this.seek(); } },
  seek() { const S = this.S, N = S.score.ev.length; S.next = 0; while (S.next < N * S.laps && this.when(S.next) < S.pos) S.next++; },
  when(k) { const { ev, LB } = this.S.score, N = ev.length; return floor(k / N) * LB + ev[k % N].t; },
  start(w) { const S = this.S; S.pre ||= new Thing(PRELUDE); const [a, b] = S.slots; S.score = compose(a || b || S.pre, a ? b : null, S.canon, S.reg); S.laps = a || b ? (S.score.LB <= 8 ? 4 : S.score.LB <= 16 ? 3 : 2) : 1; S.pos = -LOOK * S.bpm / 60 * .9; S.next = 0; S.playing = true; S.done = false; this.lights(); },
  color(voice) { const S = this.S, [a, b] = S.slots, A = a || b || S.pre, c = (voice === 1 && a && b ? b : A).as('color'); const [h, s, l] = toHsl(c); return voice === 1 && !(a && b) ? hsl(h + 40, clamp(s, .4, .9), .5) : hsl(h, clamp(s, .3, .95), clamp(l, .38, .62)); },
  take(w) { // den ferdige melodien: begge stemmene flettet til én linje
    const S = this.S; S.pre ||= new Thing(PRELUDE); if (!S.score) S.score = compose(S.slots[0] || S.pre, S.slots[1], S.canon, S.reg); const { lead, LB } = S.score, by = new Map(); for (const e of lead) { const k = round(e.t * 4), o = by.get(k); if (!o || e.voice < o.voice) by.set(k, e); } const on = [...by.keys()].sort((a, b) => a - b), mel = []; if (on[0] > 0) mel.push({ n: null, b: on[0] / 4 }); on.forEach((k, i) => { const gap = ((on[i + 1] ?? LB * 4) - k) / 4, e = by.get(k), b = min(gap, e.b); mel.push({ n: e.n, b: max(.25, b) }); if (gap - b > .2) mel.push({ n: null, b: gap - b }); });
    const n = 64, ser = Array.from({ length: n }, (_, i) => { const t = i / n * LB; let s = 0; for (const e of S.score.ev) if (e.t <= t && e.t + e.b > t) s += hz(e.n) * e.v; return +s.toFixed(1); }), [a, b] = S.slots, src = a || b; const name = a && b && S.canon ? `${a.name} og ${b.name} i kanon` : `Orgelstykke: ${(src || S.pre).name.replace(/^Orgelstykke: /, '')}`;
    const t = w.thing({ name: name.slice(0, 78), facets: { melody: mel.slice(0, 500), series: ser, color: a && b && S.canon ? mixc(a.as('color'), b.as('color'), .5) : this.color(0) }, from: src, pos: [2.42 + .1, 1.75, .35] }); (S.made ||= []).push(t); if (S.made.length > 8) { const k = S.made.findIndex(x => !w.held || w.held.id !== x.id); w.unthing(S.made.splice(k, 1)[0]); } [72, 76, 79].forEach((n, i) => this.strike(w, this.pipe(n), .4, .7, '#ffc94f', i * .1)); w.say('Stykket er ditt. Ta det med til et annet rom.');
  },
  update(w, t, dt) {
    const S = this.S; if (!S) return; S.tick++; const inside = w.player.inside; if (inside && !S.greeted && t > .8) { S.greeted = true; if (!S.playing) this.start(w); }
    let fi = 0; if (S.playing && S.score) {
      const { ev, LB } = S.score, N = ev.length, sec = 60 / S.bpm, end = LB * S.laps; S.pos += dt / sec; let guard = 0;
      while (S.next < N * S.laps && guard++ < 40) { const b = this.when(S.next), wait = (b - S.pos) * sec; if (wait > .09) break; const e = ev[S.next % N]; S.next++; if (e.late && b < LB) continue; if (wait > -.3) this.strike(w, this.pipe(e.n), e.v, e.b * sec, this.color(e.voice), max(0, wait), e.voice === 2); }
      const show = LOOK / sec; for (let k = S.next; k < N * S.laps && fi < 196; k++) { const b = this.when(k), d = b - S.pos; if (d > show) break; const e = ev[k % N]; if (e.voice === 3 || (e.late && b < LB)) continue; const P = this.pipe(e.n), src = S.stand[e.voice === 1 ? 1 : (S.slots[0] || !S.slots[1] ? 0 : 1)], c = this.color(e.voice), len = clamp(e.b * sec * .14, .02, .16), big = e.voice === 2 ? .3 : .12 + .05 * e.b; for (let j = 0; j < 4 && fi < 200; j++) { const q = clamp(1 - d / show - j * len / 3, 0, 1); if (q <= 0) continue; const lift = 1.6 + (P.n % 5) * .5 + (e.voice === 2 ? -1 : 1), m = [mix(src[0], P.mouth[0], .45) + P.out[0] * 1.5, mix(src[1], P.mouth[1], .5) + lift, mix(src[2], P.mouth[2], .35) + 1.2], u = 1 - q, s = big * (1 - j * .2) * smooth(0, .12, q); S.fly.at(fi++, { pos: [0, 1, 2].map(x => u * u * src[x] + 2 * u * q * m[x] + q * q * P.mouth[x]), size: s * 1.25, color: j ? mixc(c, '#fff6df', j * .2) : c }); } }
      if (S.pos >= end - .01 && !S.done) { S.done = true; const k = S.score.key, third = k.mode ? 3 : 4; [[near(k.root, LO), .8], [near(pc(k.root + 7), 50), .3], [near(pc(k.root + third), 57), .3], [near(k.root, 67), .6]].forEach(([n, v], i) => this.strike(w, this.pipe(n), v, 3.4, this.color(0), i * .05, i === 0)); } if (S.pos > end + 6) { S.playing = false; this.lights(); }
    }
    for (let i = fi; i < (S.fz || 0); i++) S.fly.at(i, { pos: [0, -5, 0], size: 0 }); if (fi || S.fz) S.fly.touch(); S.fz = fi;
    // pipene lyser og puster
    let sum = 0; const idle = (t * 9) % 150; for (const P of S.pipes) { const on = t < P.until && t >= (P.from || 0); P.lv += ((on ? P.force || 1 : 0) - P.lv) * (1 - exp(-dt * (on ? 16 : 3.2))); sum += P.lv; const g = max(P.lv, .1 * exp(-(((P.n - LO) - idle) ** 2) / 14)); if (abs(g - P.shown) > .004 || (g > .02 && P.lv > .02)) { P.shown = g; const b = 1 + P.lv * .045 * (1 + .5 * sin(t * 17 + P.n)); P.h.set({ glow: g * .75, glowColor: P.lv > .02 ? P.col : '#ffe3a0', scale: [b, 1, b] }); P.slot.set({ glow: .02 + g * 3.2, glowColor: P.lv > .02 ? mixc(P.col, '#fff0b8', .5) : '#ffcf6a' }); } }
    S.act += (min(1, sum / 3.2) - S.act) * (1 - exp(-dt * 4)); if (S.tick % 2) this.wave(w, t);
    for (const q of S.rings) if (q.k < 1) { q.k = min(1, q.k + dt / 2.8); if (q.k <= 0) continue; const P = q.P, k = q.k, r = P.r * 1.2 + 5.2 * (1 - pow(1 - k, 1.7)), f = k * 6.5; q.h.set({ visible: k < 1, pos: [P.mouth[0] + P.out[0] * f, P.mouth[1] + k * .4, P.mouth[2] + P.out[1] * f], scale: r, opacity: .5 * q.v * pow(1 - k, 1.6) }); }
    if (S.info > 0) { S.info -= dt; if (S.info < .6) S.info3.opacity(max(0, S.info / .6)); if (S.info <= 0) S.info3.pos(0, -3, 0); }
    if (S.tick % 2) { const d = S.dust.data; for (let i = 0; i < 110; i++) { d[i * 3 + 1] += dt * (.05 + S.act * .35) * (i % 3 + 1); d[i * 3] += sin(t * .4 + i) * .002; if (d[i * 3 + 1] > 11.5) d[i * 3 + 1] = .4; } S.dust.touch(); }
  },
});
