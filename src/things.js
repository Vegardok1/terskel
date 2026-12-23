// En «ting» er det du bærer mellom rom. Den har én eller flere fasetter (sider).
// Mangler en fasett, regnes den ut fra de andre. Derfor forstår alle rom alle ting.
//   number  et tall               text    en tekst
//   color   '#rrggbb'             series  en tallrekke [n, n, ...] (rå verdier)
//   image   {w,h,d:Uint8Array}    melody  [{n: midi-tone eller null, b: taktslag}]
//   shape   {p:[x,y,z,...], i:[a,b,c,...]}  en 3D-form, omtrent 1 meter stor
const FACETS = ['number', 'text', 'color', 'series', 'image', 'melody', 'shape'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = (typeof seed === 'number' ? seed : hash(seed)) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hsl(h, s, l) { h = ((h % 360) + 360) % 360; const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
function rgb(c) { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const v = m ? parseInt(m[1], 16) : 0x888888; return [v >> 16, (v >> 8) & 255, v & 255]; }
function toHsl(c) { const [r, g, b] = rgb(c).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [((h * 60) + 360) % 360, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; }
const hex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
/** Lineær farge [r,g,b] 0–1. Bruk den i colors på w.mesh og w.points. */
const linear = c => rgb(c).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
/** Skaler en rekke til 0..1. En flat rekke blir 0.5. */
function norm(s) { let a = Infinity, b = -Infinity; for (const v of s) { if (v < a) a = v; if (v > b) b = v; } return b - a > 1e-12 ? Array.from(s, v => (v - a) / (b - a)) : Array.from(s, () => .5); }
/** Trekk en rekke ut eller sammen til n punkter. */
function resample(s, n) { const m = s.length; if (!m) return new Array(n).fill(0); return Array.from({ length: n }, (_, i) => { const x = n > 1 ? i * (m - 1) / (n - 1) : 0, k = Math.min(m - 1, Math.floor(x)), f = x - k; return mix(s[k], s[Math.min(m - 1, k + 1)], f); }); }
const fmt = v => Number.isInteger(v) ? String(v) : String(+v.toPrecision(4)).replace('.', ',');

const WORDS = { rød: 4, sint: 4, kjærlighet: 345, hjerte: 350, oransje: 28, høst: 26, gul: 48, sol: 46, glad: 50, sommer: 52, grønn: 130, skog: 135, gress: 105, vår: 95, hage: 115, blå: 215, hav: 205, vann: 200, regn: 210, trist: 225, vinter: 200, is: 192, himmel: 208, lilla: 280, natt: 245, drøm: 265, rosa: 330, red: 4, love: 345, orange: 28, yellow: 48, sun: 46, happy: 50, green: 130, forest: 135, blue: 215, sea: 205, water: 200, sad: 225, winter: 200, sky: 208, purple: 280, night: 245, dream: 265, pink: 330 };
const SCALES = { dur: [0, 2, 4, 7, 9], moll: [0, 3, 5, 7, 10] };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'H'];
const HUES = [[15, 'rød'], [42, 'oransje'], [66, 'gul'], [160, 'grønn'], [195, 'turkis'], [250, 'blå'], [290, 'lilla'], [342, 'rosa'], [361, 'rød']];
const mean = s => s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0;

function lathe(prof, seg = 28) { // profil 0..1 fra bunn til topp -> dreid form
  const n = prof.length, p = [], i = []; for (let a = 0; a < n; a++) { const r = .06 + .44 * prof[a], y = a / (n - 1) - .5; for (let b = 0; b < seg; b++) { const t = b / seg * 2 * Math.PI; p.push(+(r * Math.cos(t)).toFixed(4), +y.toFixed(4), +(r * Math.sin(t)).toFixed(4)); } }
  for (let a = 0; a < n - 1; a++) for (let b = 0; b < seg; b++) { const c = (b + 1) % seg, q = a * seg; i.push(q + b, q + seg + b, q + c, q + c, q + seg + b, q + seg + c); }
  const bot = p.length / 3; p.push(0, -.5, 0, 0, .5, 0); for (let b = 0; b < seg; b++) { const c = (b + 1) % seg, q = (n - 1) * seg; i.push(bot, b, c, bot + 1, q + c, q + b); } return { p, i };
}
function relief(im, n = 40) { // bilde -> lukket plate med relieff
  const p = [], i = [], g = (x, y) => { const a = Math.min(im.w - 1, Math.floor(x * im.w)), b = Math.min(im.h - 1, Math.floor(y * im.h)), k = (b * im.w + a) * 3; return (im.d[k] * .3 + im.d[k + 1] * .59 + im.d[k + 2] * .11) / 255; };
  for (const z of [1, 0]) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) p.push(+(x / (n - 1) - .5).toFixed(4), +(.5 - y / (n - 1)).toFixed(4), z ? +(.05 + .2 * g(x / n, y / n)).toFixed(4) : -.05);
  const N = n * n; for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const a = y * n + x, b = a + 1, c = a + n, d = c + 1; i.push(a, c, b, b, c, d, N + a, N + b, N + c, N + b, N + d, N + c); }
  const edge = (a, b) => i.push(a, b, N + a, b, N + b, N + a); for (let k = 0; k < n - 1; k++) { edge(k, k + 1); edge((n - 1) * n + k + 1, (n - 1) * n + k); edge((k + 1) * n, k * n); edge(k * n + n - 1, (k + 1) * n + n - 1); } return { p, i };
}
const volume = s => { let v = 0; const { p, i } = s; for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3]; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return Math.abs(v / 6); };
const paint = (w, h, f) => { const d = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x / (w - 1), y / (h - 1)); d.set(c.map(v => clamp(Math.round(v), 0, 255)), (y * w + x) * 3); } return { w, h, d }; };
const shade = (c, k) => rgb(c).map(v => k < .5 ? v * (.25 + 1.5 * k) : mix(v, 255, (k - .5) * 1.5));

// Direkte oversettelser. Alt annet går via tallrekken.
const T = {
  'number>text': v => fmt(v),
  'number>color': v => hsl(v * 137.508, .62, .55),
  'number>series': v => { const r = rng(Math.round(v * 1e4)), a = 1 + r() * 3, b = 3 + r() * 6, q = r() * 6; return Array.from({ length: 48 }, (_, i) => v * (1 + .5 * Math.sin(i / 48 * 6.283 * a + q) + .22 * Math.sin(i / 48 * 6.283 * b))); },
  'text>number': t => { const m = /-?\d[\d ]*(?:[.,]\d+)?/.exec(t); return m ? parseFloat(m[0].replace(/ /g, '').replace(',', '.')) : t.split(/\s+/).filter(Boolean).length; },
  'text>color': t => { let x = 0, y = 0, n = 0; for (const w of t.toLowerCase().match(/[a-zæøå]+/g) || []) { const k = Object.keys(WORDS).find(k => w === k || (k.length > 3 && w.startsWith(k))); if (k) { x += Math.cos(WORDS[k] / 57.2958); y += Math.sin(WORDS[k] / 57.2958); n++; } } const m = /#[0-9a-f]{6}/i.exec(t); return m ? m[0].toLowerCase() : hsl(n ? Math.atan2(y, x) * 57.2958 : hash(t) % 360, .6, .55); },
  'text>series': t => { const w = t.split(/\s+/).filter(Boolean); if (w.length >= 8) return w.slice(0, 200).map(x => x.length); const c = [...(t || ' ')].slice(0, 200).map(x => x.toLowerCase().charCodeAt(0) % 64); return c.length >= 8 ? c : resample(c, 12); },
  'color>number': c => Math.round(toHsl(c)[0]),
  'color>text': c => { const [h, s, l] = toHsl(c); if (l < .1) return 'svart'; if (l > .93) return 'hvit'; if (s < .12) return 'grå'; const n = HUES.find(x => h < x[0])[1]; return (l < .35 ? 'mørk ' : l > .72 ? 'lys ' : '') + n; },
  'color>series': c => { const v = rgb(c); return resample([v[0], v[1], v[2], v[0]], 24); },
  'color>image': c => paint(48, 48, (x, y) => shade(c, clamp(1 - Math.hypot(x - .5, y - .5) * 1.5, 0, 1))),
  'series>number': s => mean(s),
  'series>text': s => `${s.length} tall, fra ${fmt(Math.min(...s))} til ${fmt(Math.max(...s))}, snitt ${fmt(mean(s))}`,
  'series>color': s => { const n = norm(s), k = Math.max(1, n.length >> 2), up = mean(n.slice(-k)) - mean(n.slice(0, k)); return hsl(210 - 190 * (up + 1) / 2, .62, .42 + .22 * mean(n)); },
  'series>image': (s, t) => { const n = resample(norm(s), 64), c = t.as('color'); return paint(64, 64, (x, y) => { const r = Math.hypot(x - .5, y - .5) * 2, a = (Math.atan2(y - .5, x - .5) / 6.2832 + 1) % 1, v = n[Math.floor(a * 64) % 64]; return shade(c, clamp(r < .22 + .7 * v ? .35 + .5 * v + .25 * (1 - r) : .06, 0, 1)); }); },
  'series>melody': (s, t) => { const n = resample(norm(s), clamp(s.length, 8, 32)), h = toHsl(t.as('color'))[0], sc = h < 170 || h > 320 ? SCALES.dur : SCALES.moll, root = 48 + hash(t.name || '') % 5; return n.map((v, i) => { const k = Math.round(v * 12), j = Math.abs(v - (n[i - 1] ?? .5)); return { n: root + 12 * Math.floor(k / 5) + sc[k % 5], b: j > .35 ? 1 : i % 4 === 3 ? 1 : .5 }; }); },
  'series>shape': s => { const n = resample(norm(s), clamp(s.length, 10, 40)); return lathe(n.map((v, i) => (v * 2 + (n[i - 1] ?? v) + (n[i + 1] ?? v)) / 4)); },
  'image>number': m => { let a = 0; for (const v of m.d) a += v; return Math.round(a / m.d.length / 2.55); },
  'image>text': (m, t) => `bilde på ${m.w} × ${m.h}, mest ${T['color>text'](t.as('color'))}`,
  'image>color': m => { let r = 0, g = 0, b = 0, q = 0; for (let k = 0; k < m.d.length; k += 3) { const [x, y, z] = [m.d[k], m.d[k + 1], m.d[k + 2]], w = .02 + (Math.max(x, y, z) - Math.min(x, y, z)) / 255; r += x * w; g += y * w; b += z * w; q += w; } return hex(r / q, g / q, b / q); },
  'image>series': m => { const n = Math.min(64, m.w), o = new Array(n).fill(0), c = new Array(n).fill(0); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const j = Math.floor(x / m.w * n), k = (y * m.w + x) * 3; o[j] += m.d[k] * .3 + m.d[k + 1] * .59 + m.d[k + 2] * .11; c[j]++; } return o.map((v, j) => v / c[j]); },
  'image>shape': m => relief(m),
  'melody>number': m => m.length,
  'melody>text': m => m.slice(0, 24).map(x => x.n == null ? '–' : NAMES[x.n % 12] + (Math.floor(x.n / 12) - 1)).join(' '),
  'melody>series': m => { const o = []; let l = 60; for (const x of m) { l = x.n ?? l; for (let k = 0; k < Math.max(1, Math.round(x.b * 2)); k++) o.push(l); } return o.length >= 8 ? o : resample(o, 8); },
  'shape>number': s => +(volume(s) * 1000).toFixed(1),
  'shape>text': s => `form med ${s.p.length / 3} punkter, ${fmt(+(volume(s) * 1000).toFixed(1))} liter`,
  'shape>series': s => { const n = 32, o = new Array(n).fill(0); for (let k = 0; k < s.p.length; k += 3) { const j = clamp(Math.floor((s.p[k + 1] + .5) * n), 0, n - 1); o[j] = Math.max(o[j], Math.hypot(s.p[k], s.p[k + 2])); } for (let j = 1; j < n; j++) if (!o[j]) o[j] = o[j - 1]; return o; },
};
const ORDER = {
  number: ['text', 'series', 'melody', 'image', 'shape', 'color'], text: ['number', 'melody', 'series', 'image', 'shape', 'color'],
  color: ['image', 'text', 'series', 'number', 'melody', 'shape'], series: ['melody', 'image', 'shape', 'text', 'number', 'color'],
  image: ['series', 'melody', 'shape', 'text', 'number', 'color'], melody: ['series', 'image', 'shape', 'text', 'number', 'color'],
  shape: ['image', 'series', 'melody', 'text', 'number', 'color'],
};
const num = v => typeof v === 'number' && Number.isFinite(v);
const VALID = {
  number: num, text: v => typeof v === 'string' && v.length <= 20000, color: v => /^#[0-9a-f]{6}$/i.test(v),
  series: v => Array.isArray(v) && v.length >= 2 && v.length <= 4096 && v.every(num),
  image: v => v && v.w > 1 && v.h > 1 && v.w <= 256 && v.h <= 256 && v.d && v.d.length === v.w * v.h * 3,
  melody: v => Array.isArray(v) && v.length > 0 && v.length <= 512 && v.every(x => x && (x.n === null || (num(x.n) && x.n >= 0 && x.n <= 127)) && num(x.b) && x.b > 0),
  shape: v => v && v.p && v.i && v.p.length >= 9 && v.p.length <= 90000 && v.p.length % 3 === 0 && v.i.length >= 3 && v.i.length % 3 === 0 && v.i.every(k => k >= 0 && k < v.p.length / 3) && v.p.every(num),
};

class Thing {
  constructor({ id, name = 'Ting', facets = {}, trail = [] } = {}) {
    this.id = id || 't' + Math.random().toString(36).slice(2, 10); this.name = String(name).slice(0, 80); this.trail = trail.slice(-12); this.facets = {};
    for (const k of FACETS) if (facets[k] !== undefined && facets[k] !== null) { if (!VALID[k](facets[k])) throw new Error(`Tingen «${this.name}» har ugyldig ${k}`); this.facets[k] = facets[k]; }
    if (!Object.keys(this.facets).length) this.facets.text = this.name; this._c = {}; this._b = new Set();
  }
  /** Hent en side av tingen. Mangler den, regnes den ut. Gir alltid et gyldig svar. */
  as(k) {
    if (!FACETS.includes(k)) throw new Error('Ukjent fasett: ' + k); if (this.facets[k] !== undefined) return this.facets[k]; if (this._c[k] !== undefined) return this._c[k];
    this._b.add(k); try { for (const s of ORDER[k]) { if (this.facets[s] === undefined) continue; const f = T[s + '>' + k]; if (f) return this._c[k] = f(this.facets[s], this._b.has('color') && k !== 'color' ? { name: this.name, as: q => q === 'color' && this._b.has('color') ? '#8a8f98' : this.as(q) } : this); } } finally { this._b.delete(k); }
    return this._c[k] = T['series>' + k](this.as('series'), this);
  }
  has(k) { return this.facets[k] !== undefined; }
  toJSON() { const f = { ...this.facets }; if (f.image) f.image = { w: f.image.w, h: f.image.h, b: b64(f.image.d) }; return { id: this.id, name: this.name, trail: this.trail, facets: f }; }
  static from(o) { const f = { ...(o.facets || {}) }; if (f.image && f.image.b) f.image = { w: f.image.w, h: f.image.h, d: unb64(f.image.b) }; return new Thing({ ...o, facets: f }); }
}
const b64 = d => { let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export { FACETS, VALID, Thing, clamp, mix, hash, rng, hsl, rgb, linear, toHsl, hex, norm, resample, fmt, lathe, relief, volume, SCALES, NAMES };
