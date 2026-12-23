// Veveriet: en stor oppstadvev med steinlodd. Alt som legges her, blir til et ekte bindemønster og vevd tøy.
// Renning (E) er trådene som henger. Innslag (P) er tråden skyttelen fører. up[p*E+e] = 1 der renningen ligger øverst.
const E = 112, P = 100, CELL = .052, WIDE = E * CELL, TALL = P * CELL, TOP = 6.02, ROWS = 10, ZL = -1.6;
const KINDS = ['toskaft', 'kypert', 'sateng', 'jacquard'], TITLE = { toskaft: 'Toskaft', kypert: 'Kypert', sateng: 'Sateng', jacquard: 'Jacquard' };
const V = {}, WOOL = '#efe5cf';
const lin1 = v => { v = clamp(v, 0, 255) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
const blend = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(mix(x[0], y[0], t), mix(x[1], y[1], t), mix(x[2], y[2], t)); };

/* ================= Vevlære ================= */
/** Farger som om garnet var farget i samme kjele: hovedfargen fra tingen, resten ut fra den. */
function dyes(color) {
  const [h, s0, l0] = toHsl(color), grey = s0 < .1, s = grey ? .1 : clamp(s0, .42, .72), l = clamp(l0, .32, .5);
  const main = hsl(h, s, l), yellow = h > 32 && h < 64; return { main, deep: hsl(h + 14, grey ? .12 : .42, .19), warm: hsl(grey ? 205 : h + 178, grey ? .4 : .36, .4), gold: yellow ? '#a63d2f' : '#d6a035', soft: blend(WOOL, main, .34), wool: WOOL };
}
/** Tallrekken bestemmer trederekkefølgen: opp når tallene stiger, ned når de faller. Speilvendt om midten. */
function walk(series, n, S, seg) { const half = Math.ceil(n / 2), v = resample(norm(series), seg + 1), o = new Array(n); let k = 0; for (let i = 0; i < half; i++) { const a = Math.min(seg - 1, Math.floor(i / half * seg)); o[i] = k; k = (k + (v[a + 1] >= v[a] ? 1 : S - 1)) % S; } for (let i = half; i < n; i++) o[i] = o[n - 1 - i]; return o; }
/** Striper: hver verdi blir en stripe, høyden velger farge, bredden følger tallet. Speilvendt. */
function bands(series, n, seg, pal) { const half = Math.ceil(n / 2), v = resample(norm(series), seg), w = v.map(x => 2 + Math.round(x * 7)), sum = w.reduce((a, b) => a + b, 0), o = new Array(n), rank = v.map((x, i) => v.filter((y, j) => y < x || (y === x && j < i)).length / seg); let c = 0, k = 0; for (let i = 0; i < half; i++) { while (k < seg - 1 && i >= (c + w[k]) / sum * half) { c += w[k]; k++; } o[i] = pal[Math.min(pal.length - 1, Math.floor(rank[k] * pal.length))]; } for (let i = half; i < n; i++) o[i] = o[n - 1 - i]; return o; }
const TIES = [[1, 1, 0, 0, 1, 1, 0, 0], [1, 1, 1, 0, 1, 0, 0, 0], [1, 1, 1, 0, 0, 1, 0, 0], [1, 1, 0, 1, 0, 0, 1, 0], [1, 1, 1, 0, 0, 0, 1, 0]];
/** Hele oppskriften på tøyet: tredning, oppbinding, tråkking, farger og hva som ligger øverst i hvert kryss. */
function draft(src, kind) {
  const c = dyes(src.color), up = new Uint8Array(E * P), txt = [...(src.text || src.name || 'vev')].slice(0, 400).map(x => x.toLowerCase().codePointAt(0) % 41), words = resample(txt.length > 1 ? txt : [txt[0] || 1, 3, 2], Math.min(60, Math.max(6, txt.length))); let thread, treadle, tie, warp, weft, shafts;
  if (kind === 'toskaft') { shafts = 2; thread = Array.from({ length: E }, (_, e) => e % 2); treadle = Array.from({ length: P }, (_, p) => p % 2); tie = [[1, 0], [0, 1]]; warp = bands(src.series, E, 15, [c.main, c.main, c.wool, c.deep, c.wool, c.gold]); weft = bands(words, P, 13, [c.main, c.wool, c.main, c.deep, c.warm]); }
  else if (kind === 'kypert') { shafts = 8; const t = TIES[hash(src.text || src.name) % TIES.length]; tie = Array.from({ length: 8 }, (_, a) => Array.from({ length: 8 }, (_, s) => t[(s + a) % 8])); thread = walk(src.series, E, 8, 11); treadle = walk(words, P, 8, 10); warp = bands(src.series, E, 7, [c.wool, c.wool, c.wool, c.soft]); weft = bands(words, P, 11, [c.main, c.main, c.main, c.deep, c.warm, c.gold]); }
  else if (kind === 'sateng') { shafts = 16; const S = resample(norm(src.series), 14), T = resample(norm(words), 13), cut = a => [...a].sort((x, y) => x - y)[a.length >> 1], cs = cut(S), ct = cut(T), blk = (a, c2, i, n, m) => { const j = Math.min(i, n - 1 - i); return a[Math.min(m - 1, Math.floor(j / (n / 2) * m))] > c2 ? 1 : 0; };
    thread = Array.from({ length: E }, (_, e) => e % 8 + 8 * blk(S, cs, e, E, 14)); treadle = Array.from({ length: P }, (_, p) => p % 8 + 8 * blk(T, ct, p, P, 13)); tie = Array.from({ length: 16 }, (_, a) => Array.from({ length: 16 }, (_, s) => { const one = s % 8 === (a % 8) * 3 % 8, face = (s >> 3) ^ (a >> 3); return face ? (one ? 0 : 1) : (one ? 1 : 0); })); warp = bands(src.series, E, 9, [c.wool, c.wool, c.soft]); weft = bands(words, P, 7, [c.main, c.main, c.main, c.deep, c.gold]); }
  else return jacquard(src, c);
  for (let p = 0; p < P; p++) for (let e = 0; e < E; e++) up[p * E + e] = tie[treadle[p]][thread[e]];
  return { kind, shafts, thread, treadle, tie, warp, weft, up, c };
}
/** Bildevev: hver renningstråd løftes for seg. Lysheten velger hvor mye innslag som vises, i åttebinds satengtrinn, så alt henger sammen. */
function jacquard(src, c) {
  const im = src.image, up = new Uint8Array(E * P), B = 5, iw = E - 2 * B, ih = P - 2 * B, k = Math.max(im.w / iw, im.h / ih), g = new Float32Array(E * P).fill(-1), wc = Array.from({ length: E }, () => [0, 0, 0, 0]), fc = Array.from({ length: P }, () => [0, 0, 0, 0]); let lo = 1, hi = 0; const px = [];
  for (let p = 0; p < P; p++) for (let e = 0; e < E; e++) { const x = (e - E / 2 + .5) * k + im.w / 2, y = (p - P / 2 + .5) * k + im.h / 2; if (x < 0 || y < 0 || x >= im.w || y >= im.h || e < B || p < B || e >= E - B || p >= P - B) continue; let r = 0, gg = 0, b = 0, n = 0; const h = Math.max(0, k / 2 - .5); for (let yy = Math.max(0, Math.floor(y - h)); yy <= Math.min(im.h - 1, y + h); yy++) for (let xx = Math.max(0, Math.floor(x - h)); xx <= Math.min(im.w - 1, x + h); xx++) { const q = (yy * im.w + xx) * 3; r += im.d[q]; gg += im.d[q + 1]; b += im.d[q + 2]; n++; } if (!n) continue; r /= n; gg /= n; b /= n; const l = (r * .3 + gg * .59 + b * .11) / 255; g[p * E + e] = l; px.push(l); if (l < lo) lo = l; if (l > hi) hi = l; const w1 = 1.02 - l, w2 = .02 + l * l; for (const [a, w] of [[wc[e], w1 * w1], [fc[p], w2]]) { a[0] += r * w; a[1] += gg * w; a[2] += b * w; a[3] += w; } }
  px.sort((a, b) => a - b); if (px.length) { lo = px[Math.floor(px.length * .02)]; hi = px[Math.floor(px.length * .98)]; } const flat = hi - lo < .03;
  for (let p = 0; p < P; p++) for (let e = 0; e < E; e++) { const v = g[p * E + e]; if (v < 0) { up[p * E + e] = (e + p) % 4 < 2 ? 1 : 0; continue; } const L = clamp(Math.round((flat ? .5 : clamp((v - lo) / (hi - lo), 0, 1)) * 8), 1, 7); up[p * E + e] = ((e - 3 * p) % 8 + 8) % 8 < L ? 0 : 1; }
  const tone = (a, dark) => { if (!a[3]) return dark ? c.deep : c.main; const h = toHsl(hex(a[0] / a[3], a[1] / a[3], a[2] / a[3])); return dark ? hsl(h[0], Math.min(.6, h[1] * 1.2), clamp(h[2] * .72, .17, .33)) : hsl(h[0], Math.min(.72, h[1] * 1.25), clamp(h[2] * 1.12, .5, .84)); };
  const near = (a, i, dark) => { const s = [0, 0, 0, 0]; for (let d = -1; d <= 1; d++) { const q = a[i + d]; if (q) for (let j = 0; j < 4; j++) s[j] += q[j]; } return tone(s, dark); };
  return { kind: 'jacquard', shafts: E, thread: null, treadle: null, tie: null, warp: wc.map((_, i) => near(wc, i, true)), weft: fc.map((_, i) => near(fc, i, false)), up, c };
}
/** Tegn tøyet tråd for tråd. px = bildepunkter per kryss. back = baksiden, der alt er omvendt. */
function paintCloth(d, px, back, p0 = 0, p1 = P, fibre = px > 5) {
  const w = E * px, h = (p1 - p0) * px, o = new Uint8Array(w * h * 3), W = d.warp.map(rgb), F = d.weft.map(rgb), at = (p, e) => p < 0 || p >= P || e < 0 || e >= E ? -1 : back ? 1 - d.up[p * E + e] : d.up[p * E + e], prof = Array.from({ length: px }, (_, i) => { const u = ((i + .5) / px * 2 - 1) * .96; return .5 + .54 * Math.sqrt(1 - u * u); });
  for (let p = p0; p < p1; p++) for (let q = 0; q < E; q++) {
    const e = back ? E - 1 - q : q, s = at(p, e), c = s ? W[e] : F[p], a = s ? at(p - 1, e) === 1 : at(p, e + (back ? 1 : -1)) === 0, b = s ? at(p + 1, e) === 1 : at(p, e + (back ? -1 : 1)) === 0, tint = .96 + .08 * ((Math.imul(s ? e + 7 : p + 131, 2654435761) >>> 24) / 255);
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const across = s ? x : y, along = ((s ? y : x) + .5) / px; let k = prof[across] * tint; if (!a) k *= .66 + .34 * Math.min(1, along * 2.4); if (!b) k *= .66 + .34 * Math.min(1, (1 - along) * 2.4); if (fibre) k *= 1 + .07 * Math.sin(((s ? y + p * px : x + q * px) + across * (s ? 1.1 : -1.1)) * 6.2832 / (px * .5)); const i = (((p - p0) * px + y) * w + q * px + x) * 3; o[i] = Math.min(255, c[0] * k); o[i + 1] = Math.min(255, c[1] * k); o[i + 2] = Math.min(255, c[2] * k); }
  }
  return { w, h, d: o };
}
/** Bindemønsteret slik vevere tegner det: tredning øverst, oppbinding i hjørnet, tråkking til høyre. */
function drawDraft(d) {
  const N = 48, S = d.tie ? d.shafts : 0, q = 5, gap = S ? 2 : 0, W = (N + gap + S) * q + 1, H = (N + gap + S) * q + 1, o = new Uint8Array(W * H * 3).fill(250); for (let i = 0; i < o.length; i += 3) { o[i] = 251; o[i + 1] = 246; o[i + 2] = 235; }
  const box = (x, y, on, c) => { for (let b = 0; b <= q; b++) for (let a = 0; a <= q; a++) { const i = ((y * q + b) * W + x * q + a) * 3, edge = !a || !b || a === q || b === q, v = edge ? [203, 190, 168] : on ? c : null; if (v) { o[i] = v[0]; o[i + 1] = v[1]; o[i + 2] = v[2]; } } }; const ink = [52, 44, 40], e0 = E / 2 - N / 2, p0 = P / 2 - N / 2;
  for (let p = 0; p < N; p++) for (let e = 0; e < N; e++) { const u = d.up[(p0 + p) * E + e0 + e]; box(e, S + gap + p, 1, rgb(u ? d.warp[e0 + e] : d.weft[p0 + p])); }
  if (S) { for (let e = 0; e < N; e++) for (let s = 0; s < S; s++) box(e, S - 1 - s, d.thread[e0 + e] === s, ink); for (let a = 0; a < S; a++) for (let s = 0; s < S; s++) box(N + gap + a, S - 1 - s, d.tie[a][s], rgb(d.c.main)); for (let p = 0; p < N; p++) for (let a = 0; a < S; a++) box(N + gap + a, S + gap + p, d.treadle[p0 + p] === a, ink); }
  return { w: W, h: H, d: o };
}
/** PNG uten komprimering: gyldig zlib-strøm med lagrede blokker, Adler-32 og CRC-32. */
function png({ w, h, d }) {
  const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), raw = new Uint8Array(h * (w * 3 + 1)); for (let y = 0; y < h; y++) raw.set(d.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  const nb = Math.max(1, Math.ceil(raw.length / 65535)), z = new Uint8Array(2 + raw.length + 5 * nb + 4); z[0] = 0x78; z[1] = 1; let q = 2; for (let k = 0; k < nb; k++) { const a = raw.subarray(k * 65535, (k + 1) * 65535), n = a.length; z[q] = k === nb - 1 ? 1 : 0; z[q + 1] = n & 255; z[q + 2] = n >> 8; z[q + 3] = ~n & 255; z[q + 4] = (~n >> 8) & 255; z.set(a, q + 5); q += 5 + n; }
  let A = 1, B = 0; for (let i = 0; i < raw.length;) { const m = Math.min(raw.length, i + 3800); for (; i < m; i++) { A += raw[i]; B += A; } A %= 65521; B %= 65521; } new DataView(z.buffer).setUint32(q, ((B << 16) | A) >>> 0);
  const out = new Uint8Array(8 + 25 + 12 + z.length + 12), D = new DataView(out.buffer); out.set([137, 80, 78, 71, 13, 10, 26, 10]); let o = 8; const chunk = (name, data) => { D.setUint32(o, data.length); for (let i = 0; i < 4; i++) out[o + 4 + i] = name.charCodeAt(i); out.set(data, o + 8); let c = 0xffffffff; for (let i = o + 4; i < o + 8 + data.length; i++) c = T[(c ^ out[i]) & 255] ^ (c >>> 8); D.setUint32(o + 8 + data.length, (c ^ 0xffffffff) >>> 0); o += 12 + data.length; };
  const head = new Uint8Array(13), hd = new DataView(head.buffer); hd.setUint32(0, w); hd.setUint32(4, h); head[8] = 8; head[9] = 2; chunk('IHDR', head); chunk('IDAT', z); chunk('IEND', new Uint8Array(0)); return out;
}
/** WIF: filformatet veveprogrammer og datavever leser. */
function wif(d, name) {
  const pal = [...new Set([...d.warp, ...d.weft])], id = c => pal.indexOf(c) + 1, L = ['[WIF]', 'Version=1.1', 'Date=January 1, 2026', 'Source Program=Terskel Veveriet', 'Source Version=1', '', '[CONTENTS]', 'COLOR PALETTE=yes', 'TEXT=yes', 'WEAVING=yes', 'WARP=yes', 'WEFT=yes', 'COLOR TABLE=yes', 'THREADING=yes', d.tie ? 'TIEUP=yes' : 'LIFTPLAN=yes', ...(d.tie ? ['TREADLING=yes'] : []), 'WARP COLORS=yes', 'WEFT COLORS=yes', '', '[COLOR PALETTE]', `Entries=${pal.length}`, 'Form=RGB', 'Range=0,255', '', '[TEXT]', `Title=${String(name).replace(/[\r\n]+/g, ' ').slice(0, 60)}`, '', '[WEAVING]', `Shafts=${d.shafts}`, `Treadles=${d.tie ? d.tie.length : 0}`, 'Rising Shed=yes', '', '[WARP]', `Threads=${E}`, 'Units=centimeters', 'Spacing=0.1', '', '[WEFT]', `Threads=${P}`, 'Units=centimeters', 'Spacing=0.1', ''];
  const sec = (n, rows) => L.push(`[${n}]`, ...rows, ''); sec('COLOR TABLE', pal.map((c, i) => `${i + 1}=${rgb(c).join(',')}`)); sec('THREADING', Array.from({ length: E }, (_, e) => `${e + 1}=${d.thread ? d.thread[e] + 1 : e + 1}`));
  if (d.tie) { sec('TIEUP', d.tie.map((r, a) => `${a + 1}=${r.map((v, s) => v ? s + 1 : 0).filter(Boolean).join(',')}`)); sec('TREADLING', d.treadle.map((a, p) => `${p + 1}=${a + 1}`)); } else sec('LIFTPLAN', Array.from({ length: P }, (_, p) => { const r = []; for (let e = 0; e < E; e++) if (d.up[p * E + e]) r.push(e + 1); return `${p + 1}=${r.join(',')}`; }));
  sec('WARP COLORS', d.warp.map((c, i) => `${i + 1}=${id(c)}`)); sec('WEFT COLORS', d.weft.map((c, i) => `${i + 1}=${id(c)}`)); return L.join('\r\n');
}

/* ================= Rommet ================= */
const wave = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1))), blob = (w, h, f) => { const d = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(f(x / (w - 1), y / (h - 1)).map(v => clamp(Math.round(v), 0, 255)), (y * w + x) * 3); return { w, h, d }; };
const rose = blob(64, 64, (x, y) => { const a = Math.atan2(y - .5, x - .5), r = Math.hypot(x - .5, y - .5), p = .3 + .13 * Math.cos(8 * a), q = .15 + .05 * Math.cos(8 * a + Math.PI); return r < .06 ? [235, 190, 80] : r < q ? [120, 30, 40] : r < p ? [226, 96, 72] : r < p + .05 ? [250, 226, 190] : Math.abs(x - .5) + Math.abs(y - .5) > .72 ? [214, 168, 80] : [30, 58, 84]; });
const START = { name: 'Fjordrose', text: 'Rosa på veggen og regn over fjorden', color: '#b23a2e', series: wave(24, t => Math.sin(t * 9) + t * 1.4 + .5 * Math.sin(t * 23)), image: rose, kind: 'kypert', example: true };
const OLD = [['Høstbrev', 'Løvet faller stille i lia', '#c98a1e', 'toskaft', 5], ['Vinterhav', 'Havet er mørkt og snøen er hvit', '#24527a', 'sateng', 7], ['Åttebladsrose', 'Rose', '#b23a2e', 'jacquard', 4], ['Lyngheia', 'Lyng og lav og lange skygger', '#8a4a78', 'kypert', 11]].map(([name, text, color, kind, f]) => ({ name, text, color, kind, series: wave(24, t => Math.sin(t * f) + .6 * Math.sin(t * f * 2.7 + 1)), image: rose, example: true }));

room({
  id: 'veveri', name: 'Veveriet', about: 'Legg en ting ved veven. Den blir til et ekte mønster og vevd tøy.', size: [18, 8, 17], accent: '#2f5d7c',
  setup(w) {
    w.env({ sky: ['#a9c9e6', '#f4ead6'], ambient: ['#fff3e2', .6], sun: { dir: [-.82, .6, .5], color: '#ffeccb', intensity: 1.05 }, floor: { kind: 'wood', color: '#cfb48c' }, walls: { kind: 'plaster', color: '#86a8ab' }, ceiling: { color: '#f7f1e4' } });
    const oak = '#a87850', birch = '#d3aa78', blue = '#2f5d7c', cream = '#fbf5e8', dark = '#3a2a22'; Object.assign(V, { w, row: 0, u: 0, state: 'vev', speed: 2.2, rush: 0, wait: 0, gift: null, next: null, hung: [], slot: 0, dir: 1, info: 0, sway: [] });

    /* --- takbjelker og blått brystpanel --- */
    for (const z of [-6.4, -2.2, 2, 6.2]) w.box({ size: [18, .34, .28], pos: [0, 7.7, z], color: birch, rough: .85 }); for (const x of [-4.9, 4.9]) w.box({ size: [.26, .26, 17], pos: [x, 7.42, 0], color: birch, rough: .85 });
    const pan = w.instances({ shape: 'box', count: 64, color: '#5f8aa3' }); let k = 0; const plank = (x, z, r) => { if (k < 64) pan.at(k, { pos: [x, .62, z], size: [.98, 1.24, .05], rot: [0, r, 0], color: k % 2 ? '#3f6d82' : '#3a667b' }), k++; }; for (let i = 0; i < 17; i++) { const z = -8 + i; if (Math.abs(z) > 1.6) { plank(-8.95, z, Math.PI / 2); plank(8.95, z, Math.PI / 2); } } for (let i = 0; i < 18; i++) { const x = -8.5 + i; if (Math.abs(x) > 1.6) { plank(x, -8.45, 0); plank(x, 8.45, 0); } } while (k < 64) pan.at(k++, { pos: [0, -5, 0], size: 0 });

    /* --- vinduer mot fjorden --- */
    const view = blob(120, 150, (x, y) => { const h1 = .52 - .13 * Math.sin(x * 5 + 1) - .05 * Math.sin(x * 13), h2 = .6 - .08 * Math.sin(x * 7 + 3) - .03 * Math.sin(x * 21), s = [mix(176, 250, y * 1.7), mix(206, 238, y * 1.7), mix(232, 214, y * 1.7)]; return y > .7 ? [mix(150, 96, (y - .7) * 3), mix(186, 140, (y - .7) * 3), mix(200, 160, (y - .7) * 3)].map(v => v + 9 * Math.sin(y * 260 + x * 6)) : y > h2 ? [92, 124, 122] : y > h1 ? [142, 168, 178] : s; });
    const bars = w.instances({ shape: 'box', count: 3 * 9, color: '#ffffff', rough: .7 }); [-5.9, 4.1, 6.9].forEach((z, i) => { if (i === 2) z = 7.2; w.picture({ image: view, size: [2.3, 3.1], pos: [-8.93, 3.5, z], rot: [0, Math.PI / 2, 0], glow: 1 }); for (let j = 0; j < 9; j++) bars.at(i * 9 + j, j < 4 ? { pos: [-8.88, 3.5, z + (j - 1.5) * .8], size: [.1, 3.3, j === 0 || j === 3 ? .14 : .06] } : j < 8 ? { pos: [-8.88, 1.95 + (j - 4) * 1.035, z], size: [.1, j === 4 || j === 7 ? .14 : .06, 2.5] } : { pos: [-8.8, 1.86, z], size: [.3, .08, 2.8] }); });

    /* --- garnveggen: alle plantefargene, sortert --- */
    const cols = 8, rows = 6, cub = w.instances({ shape: 'box', count: 2 * (cols + 1 + rows + 1), color: birch, rough: .85 }), yarn = w.instances({ shape: 'sphere', count: 2 * cols * rows, rough: .95 }), wrap = w.instances({ shape: 'cyl', count: 2 * cols * rows * 2 }); k = 0; let b = 0;
    for (const s of [-1, 1]) { const x0 = s * 5.55, y0 = .5, cw = .72; for (let i = 0; i <= cols; i++) cub.at(b++, { pos: [x0 + (i - cols / 2) * cw, y0 + rows * cw / 2, -8.05], size: [.05, rows * cw + .05, .72], color: birch }); for (let j = 0; j <= rows; j++) cub.at(b++, { pos: [x0, y0 + j * cw, -8.05], size: [cols * cw + .05, .05, .72], color: birch });
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const f = ((s < 0 ? i : i + cols) + .5) / (2 * cols), hue = [352, 8, 18, 28, 38, 46, 58, 82, 110, 150, 178, 198, 210, 226, 270, 318][Math.floor(f * 16)], c = hsl(hue + (w.random() - .5) * 8, .34 + .28 * w.random(), .26 + j / rows * .46), r = .54 + w.random() * .1, x = x0 + (i + .5 - cols / 2) * cw, y = y0 + j * cw + .03 + r / 2, z = -7.98 + w.random() * .06, a = w.random() * 3; yarn.at(k, { pos: [x, y, z], size: [r, r * .94, r], color: c }); wrap.at(k * 2, { pos: [x, y, z], size: [r * 1.012, .075, r * 1.012], rot: [1.2 + a * .2, 0, a], color: blend(c, '#ffffff', .16) }); wrap.at(k * 2 + 1, { pos: [x, y, z], size: [r * 1.008, .06, r * 1.008], rot: [a * .5, .5, -.8 + a * .2], color: blend(c, '#2a1a14', .14) }); k++; } }
    w.block({ min: [-8.6, -8.5], max: [-2.5, -7.6] }); w.block({ min: [2.5, -8.5], max: [8.6, -7.6] });

    /* --- veven --- */
    const L = w.group({ pos: [0, 0, ZL] }), X = WIDE / 2; V.loom = L; for (const s of [-1, 1]) { w.box({ size: [.36, 6.9, .36], pos: [s * (X + .42), 3.45, -.12], color: oak, rough: .7, parent: L }); w.box({ size: [.5, .26, 2], pos: [s * (X + .42), .13, 0], color: oak, rough: .7, parent: L }); w.box({ size: [.16, 1.9, .16], pos: [s * (X + .42), .92, .52], rot: [-.62, 0, 0], color: oak, rough: .7, parent: L }); w.cyl({ r: .3, h: .12, pos: [s * (X + .72), TOP + .2, 0], rot: [0, 0, Math.PI / 2], color: blue, rough: .6, parent: L }); w.sphere({ r: .21, seg: 20, pos: [s * (X + .42), 7, -.12], color: blue, rough: .6, parent: L }); for (let j = 0; j < 4; j++) w.box({ size: [.05, .62, .07], pos: [s * (X + .81), TOP + .2, 0], rot: [j * Math.PI / 4, 0, 0], color: birch, parent: L }); w.block({ min: [s > 0 ? X + .1 : -X - .8, ZL - 1], max: [s > 0 ? X + .8 : -X - .1, ZL + 1] }); }
    w.cyl({ r: .17, h: WIDE + 1.4, seg: 24, pos: [0, TOP + .2, 0], rot: [0, 0, Math.PI / 2], color: birch, rough: .7, parent: L }); w.box({ size: [WIDE + 1.2, .2, .16], pos: [0, 6.72, -.12], color: oak, rough: .7, parent: L }); w.block({ min: [-X, ZL - .3], max: [X, ZL + .3] });
    V.rods = [-1, 1].map(s => w.cyl({ r: .055, h: WIDE + .5, seg: 14, pos: [0, 2, s * .1], rot: [0, 0, Math.PI / 2], color: s < 0 ? birch : blue, rough: .6, parent: L }));
    const R = V.reed = w.group({ parent: L }); w.box({ size: [WIDE + .5, .1, .1], pos: [0, -.19, .02], color: blue, rough: .6, parent: R }); const tooth = w.instances({ shape: 'box', count: 57, color: '#e9c68e', parent: R }); for (let i = 0; i < 57; i++) tooth.at(i, { pos: [(i - 28) * WIDE / 56, -.05, .02], size: [.022, .22, .035] });
    const sh = V.shuttle = w.group({ parent: L }); w.sphere({ r: .5, seg: 24, scale: [1.05, .17, .2], color: '#8a4b25', rough: .5, parent: sh }); V.bob = w.cyl({ r: .06, h: .5, rot: [0, 0, Math.PI / 2], pos: [0, .05, .05], color: '#b23a2e', parent: sh }); V.trail = w.cyl({ r: .021, h: 1, seg: 8, rot: [0, 0, Math.PI / 2], color: '#b23a2e', parent: L, cast: false });
    V.warp = w.instances({ shape: 'cyl', count: E * 2, parent: L, rough: .95 }); V.stones = 28; V.lodd = w.instances({ shape: 'sphere', count: 28, parent: L, rough: .9 }); V.knot = w.instances({ shape: 'cyl', count: 28, parent: L, color: '#c9b48c' }); V.st = Array.from({ length: 28 }, (_, i) => ({ s: .2 + w.random() * .05, h: .27 + w.random() * .07, c: ['#8f8b84', '#a59d90', '#77746f', '#b3a894'][i * 7 % 4], a: 0, v: 0, y: .34 + (i % 2) * .1 }));
    V.bands = Array.from({ length: P / ROWS }, () => { const n = E * ROWS, I = new Uint32Array(n * 12); for (let c = 0; c < n; c++) I.set([0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5].map(q => c * 6 + q), c * 12); return w.mesh({ positions: new Float32Array(n * 18), colors: new Float32Array(n * 18), indices: I, parent: L, double: true, rough: .95 }); });
    V.backs = V.bands.map((_, i) => w.picture({ image: blob(4, 4, () => [200, 190, 170]), size: [WIDE, ROWS * CELL], pos: [0, TOP - (i + .5) * ROWS * CELL, -.05], rot: [0, Math.PI, 0], parent: L, visible: false }));

    /* --- kurver med nøster foran veven --- */
    for (const [x, z, n] of [[-2.35, 1.35, 5], [2.35, 1.2, 4]]) { w.lathe({ points: [[0, .02], [.42, .02], [.5, .1], [.58, .42], [.62, .46], [.56, .46], [.5, .4], [0, .3]], seg: 30, pos: [x, 0, z], color: '#c79a5e', rough: .95, double: true }); for (let i = 0; i < n; i++) { const a = i * 2.4, q = i ? .27 : 0, s = w.sphere({ r: .2, seg: 20, pos: [x + q * Math.cos(a), .5 + (i ? 0 : .15), z + q * Math.sin(a)], color: WOOL, rough: .95 }); (V.balls ||= []).push(s); } w.block({ x, z, r: .55 }); }

    /* --- fillerya på golvet --- */
    const rug = draft({ name: 'Rye', text: 'filleryer fra nord til sør, striper på striper', color: '#a63d2f', series: wave(30, t => Math.sin(t * 17) + Math.sin(t * 6.3)) }, 'toskaft'); w.picture({ image: turn(paintCloth(rug, 3)), size: [2.9, 5.2], pos: [0, .015, 4.05], rot: [-Math.PI / 2, 0, 0] }); const fr = w.instances({ shape: 'box', count: 80 }); for (let i = 0; i < 80; i++) fr.at(i, { pos: [(i % 40 - 19.5) * .073, .012, i < 40 ? 1.37 : 6.73], size: [.022, .012, .17 + .03 * Math.sin(i * 5)], rot: [0, .2 * Math.sin(i * 3), 0], color: rug.weft[(i % 40) * 2] });

    /* --- opphengte tepper --- */
    V.slots = [[-6.5, 6.1, .2, .5], [6.5, 6.1, .2, -.5], [-6.3, 6.3, -4, .3], [6.3, 6.3, -4, -.3]];

    /* --- tavle og bindemønster --- */
    const easel = (x, z, r, W, H, y) => { const g = w.group({ pos: [x, 0, z], rot: [0, r, 0], scale: .86 }); w.box({ size: [W + .16, H + .16, .06], pos: [0, y, -.05], color: oak, rough: .7, parent: g }); w.box({ size: [W, H, .05], pos: [0, y, -.02], color: cream, rough: .8, parent: g }); for (const s of [-1, 1]) w.box({ size: [.08, y + H / 2, .08], pos: [s * (W / 2 - .15), (y + H / 2) / 2 - .05, -.13], rot: [.03, 0, 0], color: oak, rough: .8, parent: g }); w.block({ x, z, r: .7 }); return g; };
    const A = easel(-4.75, .95, .66, 1.86, 2.36, 1.62); w.text({ text: 'Bindemønster', size: .13, color: dark, weight: 700, pos: [0, 2.62, .02], parent: A }); V.pic = w.picture({ image: blob(4, 4, () => [250, 245, 235]), size: [1.62, 1.62], pos: [0, 1.62, .015], parent: A }); V.cap = w.text({ text: ' ', size: .066, color: '#6b5646', pos: [0, .62, .02], max: 1.7, parent: A });
    const C = easel(4.95, .95, -.66, 2.9, 2.36, 1.62); V.name = w.text({ text: 'Fjordrose', size: .15, color: dark, weight: 700, align: 'left', pos: [-1.3, 2.6, .02], max: 2.6, parent: C }); V.facts = w.text({ text: ' ', size: .078, color: '#6b5646', align: 'left', pos: [-1.3, 2.33, .02], max: 2.6, parent: C });
    V.btn = {}; KINDS.forEach((q, i) => { V.btn[q] = w.button({ label: TITLE[q], pos: [-1.05 + i * .7, 2, .04], color: '#c9b48c', parent: C, onClick: () => start({ ...V.src, kind: q }) }); }); w.button({ label: 'Ta med', pos: [-1.17, 1.32, .04], color: '#c98a1e', parent: C, onClick: () => give(V.src, V.d) }); w.button({ label: 'Lagre som bilde', pos: [-.28, 1.32, .04], color: '#b23a2e', parent: C, onClick: savePng }); w.button({ label: 'Lagre mønster', pos: [.83, 1.32, .04], color: blue, parent: C, onClick: saveWif });
    V.sl = w.slider({ label: 'Fart', min: .5, max: 12, value: 2.2, step: .1, width: 2, pos: [0, .82, .06], color: blue, parent: C, onChange: v => { V.speed = v; } });
    w.light({ color: '#fff0d6', intensity: 2.2, range: 9, pos: [0, 5.6, 4.6] }); w.light({ color: '#ffe9c8', intensity: 4, range: 8, pos: [0, 4.8, -5.6] });

    const saved = w.saved && Array.isArray(w.saved.list) ? w.saved.list.map(thaw).filter(Boolean) : []; const all = [...OLD.slice(0, Math.max(0, 4 - saved.length)), ...saved].slice(-4); all.forEach(s => hang(s, draft(s, s.kind))); begin(saved.length ? saved[saved.length - 1] : START); while (V.row < 46) lay(); // litt er alt vevd når du kommer
  },
  receive(w, t) { start({ name: t.name, text: t.as('text').slice(0, 600), color: t.as('color'), series: resample(t.as('series'), 64), image: t.as('image'), kind: t.has('image') ? 'jacquard' : V.src.kind === 'jacquard' && !V.src.example ? 'kypert' : V.src.kind, thing: t }); w.say(`${t.name} settes opp i veven.`); },
  update(w, t, dt) {
    if (V.state === 'rekk') { V.un = (V.un || 0) + dt * 130; while (V.un > 1 && V.row > 0) { V.un--; unlay(); } if (!V.row) { begin(V.next || V.src); V.next = null; V.rush = 26; } }
    else if (V.state === 'vev') { const sp = V.rush > 0 ? Math.max(9, V.speed) : V.speed; V.u += dt * sp; let n = 0; while (V.u >= 1 && V.state === 'vev' && n++ < 4) { V.u -= 1; if (V.rush > 0) V.rush--; lay(); V.dir = -V.dir; thump(); if (V.row >= P) { V.state = 'ferdig'; V.wait = t + 40; V.u = 0; finishCloth(); } } if (V.u > 1) V.u = 0; }
    else if (t > V.wait) { V.state = 'rekk'; V.next = null; }
    const yf = TOP - V.row * CELL, u = V.state === 'vev' ? V.u : .5, fly = clamp(u / .66, 0, 1), s = fly * fly * (3 - 2 * fly), x = V.dir * (s - .5) * (WIDE + 1.1), beat = u > .66 ? Math.sin((u - .66) / .34 * Math.PI) : 0, open = V.state === 'vev' ? Math.sin(clamp(u / .8, 0, 1) * Math.PI) ** .6 : 0, idle = V.state !== 'vev';
    V.shuttle.set({ pos: [idle ? X0 : x, yf - .13, .06], visible: true }); const from = -V.dir * WIDE / 2, len = Math.max(.01, Math.min(WIDE, Math.abs(clamp(x, -WIDE / 2, WIDE / 2) - from))); V.trail.set({ pos: [from + V.dir * len / 2, yf - .1 + .09 * beat, .03], scale: [1, len, 1], visible: !idle && u > .06 }); V.reed.pos(0, yf - .52 + .46 * beat, .02);
    shed(yf, open, dt); for (const h of V.hung) h.g.rot(.02 * Math.sin(t * .8 + h.k * 2), h.r + .012 * Math.sin(t * .5 + h.k), 0);
    if (t > V.info) { V.info = t + .4; const s2 = `${V.about}\n${V.state === 'ferdig' ? 'Ferdig vevd' : V.state === 'rekk' ? 'Rekkes opp' : `Innslag ${Math.min(P, V.row + 1)} av ${P}`}`; if (s2 !== V.shown) { V.shown = s2; V.facts.text(s2); } }
  },
});
const X0 = WIDE / 2 + .95;

function start(src) { V.next = src; V.state = 'rekk'; V.un = 0; mark(src.kind); }
function mark(k) { for (const q of KINDS) V.btn[q].set({ color: q === k ? '#b23a2e' : '#c9b48c' }); }
/** Sett opp renningen for et nytt tøy. */
function begin(src) {
  const d = draft(src, src.kind), W = d.warp.map(c => rgb(c).map(lin1)), F = d.weft.map(c => rgb(c).map(lin1)); V.src = src; V.d = d; V.row = 0; V.u = 0; V.state = 'vev'; mark(src.kind);
  for (let p = 0; p < P; p++) { const C = V.bands[p / ROWS | 0].colors; for (let e = 0; e < E; e++) { const o = ((p % ROWS) * E + e) * 18, s = d.up[p * E + e], c = s ? W[e] : F[p], a = s ? p > 0 && d.up[(p - 1) * E + e] : e < E - 1 && e > 0 && !d.up[p * E + e - 1], b = s ? p < P - 1 && d.up[(p + 1) * E + e] : e < E - 1 && !d.up[p * E + e + 1], t = .93 + .14 * ((Math.imul(s ? e + 7 : p + 131, 2654435761) >>> 24) / 255); for (let v = 0; v < 6; v++) { const k = t * (v === 1 ? a ? 1.04 : .74 : v === 4 ? b ? 1.04 : .74 : .4); for (let j = 0; j < 3; j++) C[o + v * 3 + j] = c[j] * k; } } }
  for (const b of V.bands) { b.positions.fill(0); b.touch('positions'); b.touch('colors'); } V.backs.forEach((b, i) => b.set({ visible: false, image: paintCloth(d, 2, true, i * ROWS, (i + 1) * ROWS) })); for (let e = 0; e < E; e++) { V.warp.at(e * 2, { color: d.warp[e] }); V.warp.at(e * 2 + 1, { color: d.warp[e] }); }
  const im = drawDraft(d); V.pic.set({ image: im }); V.cap.text(d.tie ? 'Øverst: hvilket skaft hver tråd går i. Til høyre: hva som tråkkes. Resten er tøyet.' : 'Jacquard: hver tråd løftes for seg, så hele bilder kan veves.'); V.name.text((src.name || 'Uten navn').slice(0, 24) + (src.example ? ' (eksempel)' : '')); V.about = `${TITLE[d.kind]}, ${d.tie ? d.shafts + ' skaft' : E + ' frie tråder'}. ${E} tråder i renningen.`; V.shown = '';
  const col = [d.weft[P >> 1], d.warp[E >> 1], d.c.main, d.c.deep, d.c.warm, d.c.soft, WOOL, d.c.main, d.c.warm]; V.balls.forEach((b, i) => b.color(blend(col[i % col.length], '#2a1a14', .24)));
}
/** Ett innslag: tråden legges og slås inn. Tråden som ligger øverst får en rygg, og dukker under der den slutter. */
function lay() {
  const p = V.row, d = V.d; if (p >= P) return; const b = V.bands[p / ROWS | 0], A = b.positions, y0 = TOP - p * CELL, y1 = y0 - CELL, ym = (y0 + y1) / 2, R = CELL * .52, lo = -R * .5, o = CELL * .06, put = (k, x, y, z) => { A[k] = x; A[k + 1] = y; A[k + 2] = z; };
  for (let e = 0; e < E; e++) { const k = ((p % ROWS) * E + e) * 18, x0 = (e - E / 2) * CELL, x1 = x0 + CELL, xm = x0 + CELL / 2, s = d.up[p * E + e];
    if (s) { const a = p > 0 && d.up[(p - 1) * E + e] ? R : R * .35, c = p < P - 1 && d.up[(p + 1) * E + e] ? R : R * .35; put(k, x0 - o, y0, lo); put(k + 3, xm, y0, a); put(k + 6, x1 + o, y0, lo); put(k + 9, x0 - o, y1, lo); put(k + 12, xm, y1, c); put(k + 15, x1 + o, y1, lo); }
    else { const a = e > 0 && !d.up[p * E + e - 1] ? R : R * .35, c = e < E - 1 && !d.up[p * E + e + 1] ? R : R * .35; put(k, x0, y1 - o, lo); put(k + 3, x0, ym, a); put(k + 6, x0, y0 + o, lo); put(k + 9, x1, y1 - o, lo); put(k + 12, x1, ym, c); put(k + 15, x1, y0 + o, lo); } }
  b.touch('positions'); V.row++; if (V.row % ROWS === 0) V.backs[V.row / ROWS - 1].visible(true); const c = d.weft[Math.min(P - 1, V.row)]; if (c !== V.wc) { V.wc = c; V.bob.color(c); V.trail.color(c); }
}
function unlay() { V.row--; const p = V.row, b = V.bands[p / ROWS | 0]; b.positions.fill(0, (p % ROWS) * E * 18, (p % ROWS + 1) * E * 18); b.touch('positions'); if (p % ROWS === ROWS - 1) V.backs[p / ROWS | 0].visible(false); }
/** Skillet: trådene som skal ligge øverst trekkes fram, resten blir bak. Steinene svinger etter. */
function shed(yf, open, dt) {
  const d = V.d, p = Math.min(P - 1, V.row), W = V.warp.data, per = E / V.stones, yb = .74, yh = yb + (yf - yb) * .5, L1 = yf - yh, L2 = yh - yb; V.rods[0].pos(0, yh, -.09 - .05 * open); V.rods[1].pos(0, yh - .12, .1 + .16 * open);
  for (let i = 0; i < V.stones; i++) { const s = V.st[i]; s.v += (-s.a * 16 - s.v * 1.1) * dt + (open > .02 ? .05 * Math.sin(i * 1.7 + V.row * 2.1) * dt * 14 : 0); s.a = clamp(s.a + s.v * dt, -.5, .5); }
  for (let e = 0; e < E; e++) { const up = d.up[p * E + e], z = (up ? .2 : -.11) * open, x = (e - E / 2 + .5) * CELL, g = Math.min(V.stones - 1, Math.floor(e / per)), s = V.st[g], xb = ((g + .5) * per - E / 2) * CELL + ((e % per) - per / 2 + .5) * .012, zb = Math.sin(s.a) * .2, k = e * 24; W[k] = x; W[k + 1] = (yf + yh) / 2; W[k + 2] = z / 2; W[k + 3] = .026; W[k + 4] = Math.hypot(L1, z); W[k + 5] = .026; W[k + 6] = Math.atan2(-z, L1); W[k + 7] = 0; W[k + 8] = 0; const dx = xb - x, dz = zb - z; W[k + 12] = (x + xb) / 2; W[k + 13] = (yh + yb) / 2; W[k + 14] = (z + zb) / 2; W[k + 15] = .024; W[k + 16] = Math.hypot(L2, dx, dz); W[k + 17] = .024; W[k + 18] = Math.atan2(-dz, L2); W[k + 19] = 0; W[k + 20] = Math.atan2(dx, L2); }
  V.warp.touch(); for (let i = 0; i < V.stones; i++) { const s = V.st[i], x = ((i + .5) * per - E / 2) * CELL, z = Math.sin(s.a) * .2; V.knot.at(i, { pos: [x, (yb + s.y) / 2 + .06, z * 1.1], size: [.03, Math.max(.05, yb - s.y), .03] }); V.lodd.at(i, { pos: [x, s.y - .06, z * 1.35], size: [s.s, s.h, s.s * .7], rot: [s.a, 0, .1 * Math.sin(i * 5)], color: s.c }); }
}
/** Slaget når innslaget dunkes inn. Tonen er nummeret på skaftet som ble tråkket. */
function thump() { if (!V.w.player.inside) return; const d = V.d, k = d.treadle ? d.treadle[V.row - 1] || 0 : (V.row * 3) % 8, S = SCALES.dur; V.w.play([{ n: 43 + S[k % 5] + 12 * Math.floor(k / 5 % 2), b: .3 }], { wave: 'marimba', gain: .1, pos: [0, 2, ZL] }); }
function finishCloth() { if (!V.src.done) { V.src.done = true; if (!V.src.example) { hang(V.src, V.d); keep(); } } V.w.play([55, 59, 62, 67].map(n => ({ n, b: .4 })), { wave: 'pluck', gain: .22, bpm: 130 }); }
/** Heng tøyet på en stang under taket. Det eldste må vike. */
function hang(src, d) {
  const w = V.w, k = V.slot++ % V.slots.length, [x, y, z, r] = V.slots[k], old = V.hung.find(h => h.k === k); if (old) { for (const o of old.all) o.remove(); V.hung = V.hung.filter(h => h !== old); } const H = 2.5, W = H * E / P, g = w.group({ pos: [x, y, z], rot: [0, r, 0] }), all = [];
  all.push(w.picture({ image: paintCloth(d, 3), size: [W, H], pos: [0, -H / 2, .035], parent: g, onClick: () => give(src, d) }), w.picture({ image: paintCloth(d, 2, true), size: [W, H], pos: [0, -H / 2, -.02], rot: [0, Math.PI, 0], parent: g }), w.cyl({ r: .05, h: W + .4, seg: 14, rot: [0, 0, Math.PI / 2], color: '#b9793f', rough: .7, parent: g })); for (const s of [-1, 1]) { all.push(w.cyl({ r: .012, h: 2, seg: 6, pos: [s * W * .46, 1, 0], color: '#8a6a45', parent: g }), w.sphere({ r: .085, seg: 14, pos: [s * (W / 2 + .2), 0, 0], color: '#2f5d7c', parent: g })); }
  const fr = w.instances({ shape: 'box', count: 56, parent: g }); for (let i = 0; i < 56; i++) fr.at(i, { pos: [(i - 27.5) * W / 56, -H - .07, .01], size: [.016, .16 + .03 * Math.sin(i * 3), .016], color: d.warp[i * 2] }); all.push(fr, g); V.hung.push({ k, g, r, all, src });
}
const turn = im => { const o = new Uint8Array(im.d.length), w = im.h, h = im.w; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 3, b = ((im.h - 1 - x) * im.w + y) * 3; o[a] = im.d[b]; o[a + 1] = im.d[b + 1]; o[a + 2] = im.d[b + 2]; } return { w, h, d: o }; };
const series = d => d.thread ? d.thread.map(v => v + 1) : Array.from({ length: E }, (_, e) => { let n = 0; for (let p = 0; p < P; p++) n += d.up[p * E + e]; return n; });
function give(src, d) {
  const w = V.w, p = w.player, kind = TITLE[d.kind].toLowerCase(), n = Math.max(.6, Math.hypot(p.x, p.z - 3)), near = p.inside ? [clamp(p.x * .5, -2.4, 2.4), 1.15, clamp(p.z - 1.8, .3, 5)] : [0, 1.15, 1]; if (V.gift) w.unthing(V.gift);
  V.gift = w.thing({ name: `${src.name} i ${kind}`.slice(0, 70), from: src.thing, pos: near, facets: { image: paintCloth(d, 2), color: d.c.main, series: series(d), text: `${src.name}, vevd i ${kind}. ${d.tie ? d.shafts + ' skaft, ' : ''}${E} renningstråder og ${P} innslag.` } }); w.say('Tøyet ligger foran deg. Klikk på det for å ta det med.'); return n;
}
const slug = s => (s || 'vev').toLowerCase().replace(/[^a-z0-9æøå]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'vev';
async function savePng() { const s = V.src, d = V.d, ok = await V.w.download({ filename: `${slug(s.name)}-${d.kind}.png`, data: png(paintCloth(d, 10)) }); V.w.say(ok ? 'Bildet av tøyet er lagret.' : 'Bildet ble ikke lagret.'); }
async function saveWif() { const s = V.src, d = V.d, ok = await V.w.download({ filename: `${slug(s.name)}-${d.kind}.wif`, data: wif(d, s.name || 'Vev') }); V.w.say(ok ? 'Mønsteret er lagret som WIF. Veveprogrammer kan åpne det.' : 'Mønsteret ble ikke lagret.'); }
const pack = im => { const n = 56, k = Math.min(1, n / Math.max(im.w, im.h)), w = Math.max(2, Math.round(im.w * k)), h = Math.max(2, Math.round(im.h * k)); let s = ''; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (Math.min(im.h - 1, Math.floor((y + .5) / k)) * im.w + Math.min(im.w - 1, Math.floor((x + .5) / k))) * 3; s += String.fromCharCode(im.d[q], im.d[q + 1], im.d[q + 2]); } return { w, h, b: btoa(s) }; };
function keep() { const l = V.hung.slice().filter(h => !h.src.example).slice(-4).map(({ src: s }) => ({ n: s.name, t: (s.text || '').slice(0, 200), c: s.color, k: s.kind, s: Array.from(s.series, v => +v.toPrecision(5)), im: pack(s.image) })); V.w.save({ list: l }); }
function thaw(o) { try { const b = atob(o.im.b), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); if (d.length !== o.im.w * o.im.h * 3 || !KINDS.includes(o.k) || !/^#[0-9a-f]{6}$/i.test(o.c)) return null; return { name: String(o.n), text: String(o.t), color: o.c, kind: o.k, series: o.s.length > 1 ? o.s : [1, 2], image: { w: o.im.w, h: o.im.h, d }, done: true }; } catch { return null; } }
