// Hallen: midten av huset. Én vegg per dør, og den vokser når noen bygger et nytt rom.
room({
  id: 'hall', name: 'Hallen', about: 'Alle dørene begynner her.', size: [16, 5.4, 16], accent: '#1f49c9',
  setup(w) {
    w.env({ sky: ['#8fc0e6', '#eaf3f7'], ambient: ['#fff8ec', .82], sun: { dir: [.28, 1, .2], color: '#ffe6b8', intensity: .95 }, floor: { kind: 'stone', color: '#dccfb6' }, walls: { kind: 'plaster', color: '#f0e4cf' }, ceiling: { color: '#f7efdf' } });
    const H = 5.4, flat = -Math.PI / 2;
    // stjernen i gulvet
    w.disc({ r: 3.5, pos: [0, .006, 0], rot: [flat, 0, 0], color: '#1f3f8f', seg: 72 }); w.disc({ r: 3.28, pos: [0, .009, 0], rot: [flat, 0, 0], color: '#efe3cb', seg: 72 });
    const P = [], I = [], C = []; const tri = (a, b, c, col) => { const k = P.length / 3; for (const v of [a, b, c]) { P.push(v[0], .013, v[1]); C.push(...rgb(col).map(x => (x / 255) ** 2.2)); } I.push(k, k + 1, k + 2); };
    for (const [n, R, r, off] of [[8, 2.2, .72, Math.PI / 8], [8, 3.15, .86, 0]]) for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI + off, b = Math.PI / n, tip = [Math.sin(a) * R, Math.cos(a) * R], l = [Math.sin(a - b) * r, Math.cos(a - b) * r], q = [Math.sin(a + b) * r, Math.cos(a + b) * r]; tri([0, 0], l, tip, off ? '#d99a2b' : '#1f3f8f'); tri([0, 0], tip, q, off ? '#f0bd4a' : '#4a78c9'); }
    w.mesh({ positions: P, indices: I, colors: C, double: true });
    // lyset i taket
    w.disc({ r: 2.1, pos: [0, H - .012, 0], rot: [Math.PI / 2, 0, 0], color: '#cfe6f6', glow: 1.5, seg: 64, cast: false }); w.torus({ r: 2.2, tube: .14, pos: [0, H - .03, 0], rot: [flat, 0, 0], color: '#d9b25e', metal: .7, rough: .35 }); for (let k = 0; k < 6; k++) w.box({ size: [4.2, .07, .06], pos: [0, H - .05, 0], rot: [0, k * Math.PI / 6, 0], color: '#d9b25e', metal: .6, rough: .4 });
    w.cyl({ r1: 2, r2: 2.9, h: H - .1, open: true, double: true, opacity: .016, color: '#fff3d0', glow: 1, pos: [0, H / 2, 0], cast: false });
    // sokkelen med de første tingene
    w.lathe({ points: [[1.3, 0], [1.3, .07], [1.12, .1], [1.06, .3], [1.22, .38], [1.24, .44], [0, .44]], color: '#f7eedd', seg: 72 }); w.torus({ r: 1.23, tube: .022, pos: [0, .42, 0], rot: [flat, 0, 0], color: '#c9a25a', metal: .8, rough: .3 }); w.block({ x: 0, z: 0, r: 1.15 });
    this.motes = w.points({ count: 260, size: .022, color: '#fff1c9', opacity: .75 }); this.m = Array.from({ length: 260 }, () => { const a = w.random() * 6.283, r = Math.sqrt(w.random()) * 2.5; return [Math.cos(a) * r, w.random() * H, Math.sin(a) * r, w.random() * 6]; });
    const img = { w: 48, h: 48, d: new Uint8Array(48 * 48 * 3) }; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const k = y / 47, sun = Math.hypot(x - 24, y - 26) < 8, sea = y > 30, st = sea && (y % 3 === 0) && Math.abs(x - 24) < 12 - (y - 30) * .3; const c = sun && !sea ? [255, 214, 110] : sea ? (st ? [250, 170, 90] : [40, 62, 110]) : [235 - k * 20, 120 + k * 60, 110 + k * 10]; img.d.set(c, (y * 48 + x) * 3); }
    this.start = [
      { name: 'Et brev fra huset', facets: { text: 'Velkommen inn. Ta meg med ut i hagen, så skal du se hva jeg blir til.' } },
      { name: 'Tallet 42', facets: { number: 42 } },
      { name: 'En uke med regn (eksempel)', facets: { series: [0, 2, 9, 14, 6, 1, 0, 3, 11, 17, 8, 2, 0, 0], color: '#3f7fb5' } },
      { name: 'Solnedgang', facets: { image: img } },
      { name: 'En liten trall', facets: { melody: [[67, .5], [69, .5], [71, 1], [74, .5], [71, .5], [69, 1], [67, .5], [64, .5], [67, 1.5], [null, .5], [62, .5], [64, .5], [67, 2]].map(([n, b]) => ({ n, b })), color: '#e08a3c' } },
    ];
    this.ids = {}; this.back = []; this.start.forEach((_, i) => this.put(w, i)); w.on('taken', d => { const i = this.ids[d.id]; if (i !== undefined) { delete this.ids[d.id]; this.back.push([w.t + 1.2, i]); } });
  },
  put(w, i) { const a = i / this.start.length * 2 * Math.PI, t = w.thing({ ...this.start[i], pos: [Math.sin(a) * .82, .98, Math.cos(a) * .82] }); this.ids[t.id] = i; },
  update(w, t) {
    for (const b of [...this.back]) if (t > b[0]) { this.back.splice(this.back.indexOf(b), 1); this.put(w, b[1]); }
    const d = this.motes.data; this.m.forEach((p, i) => { d[i * 3] = p[0] + Math.sin(t * .2 + p[3]) * .25; d[i * 3 + 1] = (p[1] + t * .05) % 5.2; d[i * 3 + 2] = p[2] + Math.cos(t * .17 + p[3]) * .25; }); this.motes.touch();
  },
  receive(w, g, at) { const a = Math.atan2(at[0], at[2]), r = clamp(Math.hypot(at[0], at[2]), 2, 6); w.thing({ name: g.name, facets: g.facets, from: g, pos: [Math.sin(a) * r, 1, Math.cos(a) * r] }); },
});
