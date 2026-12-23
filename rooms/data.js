// Dataskogen: en tabell blir et landskap. Hver tallkolonne er en rekke trær, og toppen av treet er verdien.
const MONTHS = ['jan.', 'feb.', 'mars', 'april', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.'];
const PAL = ['#2f6b57', '#d98f2b', '#4a7fa0', '#b5532f', '#8aa63a', '#7a5c86']; // én farge per kolonne
const MAXT = 52, MAXC = 6, X0 = 3, HALF = 11.6, BEND = .014, INK = '#26332d';
const lin1 = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const L = c => rgb(c).map(v => lin1(v / 255));
const mx = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const show = v => { if (!Number.isFinite(v)) return '–'; const a = Math.abs(v), s = a >= 1000 ? Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') : a >= 100 ? String(Math.round(v)) : a >= 10 ? String(+v.toFixed(1)) : String(+v.toPrecision(2)); return s.replace('.', ',').replace('-', '−'); };
const cut = (s, n) => { s = String(s).trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

/* ---------- les en tabell ---------- */
const MISSING = /^(|na|n\/a|nan|null|none|mangler|ukjent|-|–|—|\.|\.\.|\?|#n\/a)$/i;
function cells(text) { // tekst -> rader med felt. Tåler anførselstegn, linjeskift i felt og ulike skilletegn
  text = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); let sep = null; const m = /^"?sep=(.)"?\n/i.exec(text); if (m) { sep = m[1]; text = text.slice(m[0].length); }
  if (!sep) {
    const probe = text.split('\n').filter(l => l.trim()).slice(0, 40); let best = 0;
    for (const d of [';', '\t', '|', ',']) {
      const n = probe.map(l => { let q = false, k = 0; for (const c of l) { if (c === '"') q = !q; else if (c === d && !q) k++; } return k; }), f = {}; for (const k of n) if (k) f[k] = (f[k] || 0) + 1;
      const top = Math.max(0, ...Object.values(f)), share = top / Math.max(1, probe.length); if (share > best + .15) { best = share; sep = d; }
    }
    if (sep === ',' && probe.length > 1 && !probe[0].includes(',') && probe.slice(1).every(l => /^"?-?\d+,\d+"?$/.test(l.trim()))) sep = null; // én kolonne med desimalkomma
  }
  const rows = []; let row = [], cur = '', q = false; const end = () => { row.push(cur); cur = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; };
  for (let i = 0; i < text.length && rows.length < 200000; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"' && !cur.trim()) { q = true; cur = ''; } else if (c === sep) { row.push(cur); cur = ''; } else if (c === '\n') end(); else cur += c; } end();
  rows.sep = sep; return rows;
}
function toDate(s) { // -> dager siden 1970, eller null
  s = s.trim(); let m = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?(?:[T ](\d{1,2}):(\d{2}))?/.exec(s), y, a, d, f = 0;
  if (m) { y = +m[1]; a = +m[2]; d = +(m[3] || 1); f = m[4] ? (+m[4] + +m[5] / 60) / 24 : 0; } else if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?:[T ,]+(\d{1,2}):(\d{2}))?/.exec(s))) { d = +m[1]; a = +m[2]; y = +m[3]; if (y < 100) y += y < 70 ? 2000 : 1900; if (a > 12 && d <= 12) [a, d] = [d, a]; f = m[4] ? (+m[4] + +m[5] / 60) / 24 : 0; }
  else if ((m = /^(?:(\d{1,2})\.? )?([a-zæøå]{3,9})\.? (\d{4})$/i.exec(s))) { a = ['jan', 'feb', 'mar', 'apr', 'ma', 'jun', 'jul', 'aug', 'sep', 'o', 'nov', 'de'].findIndex(k => m[2].toLowerCase().startsWith(k)) + 1; d = +(m[1] || 1); y = +m[3]; } else return null;
  if (!(a >= 1 && a <= 12 && d >= 1 && d <= 31 && y > 1000)) return null; return Date.UTC(y, a - 1, d) / 864e5 + f;
}
const dateText = (d, short) => { const x = new Date(d * 864e5); return `${x.getUTCDate()}. ${MONTHS[x.getUTCMonth()]}${short ? '' : ' ' + x.getUTCFullYear()}`; };
function toNumbers(vals, semi) { // hele kolonnen leses samlet, så 1.234,5 og 1,234.5 blir riktig
  const NUM = /^((?:kr|nok|sek|dkk|usd|eur|[$€£])?\.?)([-+]?(?:\d[\d.,]*|[.,]\d+)(?:e[-+]?\d+)?)(,-|[a-zæøåµ%°€$£³²/]{0,8})$/i, parts = [], units = {}; let have = 0, ok = 0, dots = false;
  for (const raw of vals) { const s = raw.trim(); if (MISSING.test(s)) { parts.push(null); continue; } have++; const m = NUM.exec(s.replace(/[\s\u00a0\u202f']/g, '').replace(/^\((.*)\)$/, '-$1').replace('−', '-')); if (!m) { parts.push(null); continue; } ok++; parts.push(m[2]); const u = (m[3] === ',-' ? 'kr' : m[3]) || m[1]; units[u] = (units[u] || 0) + 1; }
  if (ok < 2 || ok < have * .85 || Object.keys(units).filter(u => u).length > 1) return null; const p = parts.filter(Boolean), dot = p.filter(s => s.includes('.')), com = p.filter(s => s.includes(',')); let dec = '.';
  const both = p.find(s => s.includes('.') && s.includes(',')); if (both) dec = both.lastIndexOf(',') > both.lastIndexOf('.') ? ',' : '.'; else if (com.length) dec = com.every(s => /^[-+]?\d{1,3}(,\d{3})+$/.test(s)) && com.some(s => s.split(',').length > 2) ? '.' : ','; else if (dot.length && dot.every(s => /^[-+]?\d{1,3}(\.\d{3})+$/.test(s)) && (dot.some(s => s.split('.').length > 2) || semi && dot.every(s => !/^[-+]?0/.test(s)))) { dec = ','; dots = true; }
  const out = parts.map(s => { if (s === null) return null; const v = parseFloat(dec === ',' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')); return Number.isFinite(v) ? v : null; }); return { v: out, unit: Object.keys(units).find(u => u) || '', dots };
}
const INDEX = /^(#|id|nr\.?|nummer|index|indeks|rad|row|dag|day|uke|week|måned|maned|month|år|aar|year|time|hour|minutt|sekund|kvartal)$/i;
function readTable(name, text) {
  let rows = cells(text); if (!rows.length) return null; const semi = rows.sep === ';', notes = []; const f = {}; for (const r of rows) f[r.length] = (f[r.length] || 0) + 1; const width = +Object.keys(f).sort((a, b) => f[b] - f[a] || b - a)[0];
  while (rows.length > 2 && rows[0].filter(x => x.trim()).length < Math.max(1, width * .6)) rows = rows.slice(1); // hopp over tittellinjer
  const isVal = s => MISSING.test(s.trim()) || toDate(s) !== null || /^[-+(]?[\d.,\s\u00a0]*\d[\d.,\s\u00a0]*\)?(e[-+]?\d+)?\s?%?$/i.test(s.trim()), head = rows[0], isHead = rows.length > 1 && head.filter(x => x.trim()).every(x => !isVal(x)) && head.some((h, c) => rows.slice(1, 30).some(r => isVal(r[c] || '') && (r[c] || '').trim()) || rows.length > 2);
  const body = isHead ? rows.slice(1) : rows, n0 = body.length; if (!n0) return null; const raw = [];
  for (let c = 0; c < Math.min(width, 80); c++) { const h = isHead ? (head[c] || '').trim() : '', m = /^(.*?)\s*[([]([^)\]]{1,12})[)\]]\s*$/.exec(h); raw.push({ name: (m ? m[1] : h) || `Kolonne ${c + 1}`, unit: m ? m[2] : '', s: body.map(r => (r[c] ?? '').trim()) }); }
  let date = null, index = null, label = null, cat = null; const cols = [];
  for (const c of raw) {
    const have = c.s.filter(s => !MISSING.test(s)); if (!have.length) continue; if (have.filter(s => toDate(s) !== null).length >= have.length * .85 && !/^\d+([.,]\d+)?$/.test(have[0])) { if (!date) date = c.s.map(s => MISSING.test(s) ? null : toDate(s)); continue; }
    const q = toNumbers(c.s, semi); if (q) { if (/ ?%$/.test(c.name) && c.name.length > 2) { c.name = c.name.replace(/ ?%$/, ''); q.unit = '%'; } if (q.dots) notes.push(c.name); const v = q.v, up = v.every((x, i) => x !== null && Number.isInteger(x) && (!i || x > v[i - 1])); if (up && !index && n0 > 1 && (INDEX.test(c.name) || v.every((x, i) => x === v[0] + i && v[0] < 2))) { index = { name: c.name, v }; continue; } cols.push({ name: cut(c.name, 26), unit: c.unit || q.unit, v }); continue; }
    const keys = [...new Set(have)]; if (keys.length === have.length && n0 > 1 && !label) label = c.s; else if (keys.length >= 2 && keys.length <= 24 && keys.length <= n0 / 1.5 && (!cat || cat.keys.length > 6 && keys.length <= 6)) cat = { name: c.name, keys, v: c.s };
  }
  if (!cols.length && index) cols.push({ name: index.name, unit: '', v: index.v });
  if (!cols.length && cat) { const v = cat.keys.map(k => cat.v.filter(x => x === k).length); return { name, n: v.length, labels: cat.keys.map(k => cut(k, 24)), cols: [{ name: 'Antall per ' + cut(cat.name, 16), unit: '', v }], cat: null }; }
  if (!cols.length) return null; let order = body.map((_, i) => i); if (date && date.some((d, i) => i && d !== null && date[i - 1] !== null && d < date[i - 1])) order = order.filter(i => date[i] !== null).sort((a, b) => date[a] - date[b]);
  const pick = v => order.map(i => v[i]); for (const c of cols) c.v = pick(c.v); if (cat) { cat.v = pick(cat.v); const cnt = k => cat.v.filter(x => x === k).length; if (cat.keys.length > 6) { const top = [...cat.keys].sort((a, b) => cnt(b) - cnt(a)).slice(0, 5); cat.v = cat.v.map(x => top.includes(x) ? x : 'andre'); cat.keys = [...top, 'andre']; } }
  const labels = order.map((i, k) => date && date[i] !== null ? dateText(date[i]) : index ? `${/^Kolonne \d+$/.test(index.name) ? 'nr.' : index.name.toLowerCase()} ${index.v[i]}` : label && label[i] ? cut(label[i], 24) : `rad ${k + 1}`); return { name, n: order.length, labels, cols, cat, timed: !!(date || index), dated: !!date, note: notes.length ? `Punktum i ${notes.slice(0, 2).join(' og ')} er lest som tusenskille.` : null };
}

/* ---------- regning ---------- */
const quant = (a, p) => { const x = (a.length - 1) * p, k = Math.floor(x); return a[k] + ((a[k + 1] ?? a[k]) - a[k]) * (x - k); };
function pearson(a, b) { let n = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) if (a[i] !== null && b[i] !== null) { n++; x += a[i]; y += b[i]; } if (n < 4) return { r: 0, n }; x /= n; y /= n; let p = 0, q = 0, s = 0; for (let i = 0; i < a.length; i++) if (a[i] !== null && b[i] !== null) { const u = a[i] - x, v = b[i] - y; p += u * v; q += u * u; s += v * v; } const d = Math.sqrt(q * s); return { r: d > 1e-12 ? clamp(p / d, -1, 1) : 0, n }; }
function stats(v, timed) {
  let n = 0, s = 0, lo = Infinity, hi = -Infinity, il = 0, ih = 0; v.forEach((x, i) => { if (x === null) return; n++; s += x; if (x < lo) { lo = x; il = i; } if (x > hi) { hi = x; ih = i; } }); if (!n) return { n: 0, mean: 0, lo: 0, hi: 1, il: 0, ih: 0, out: [], miss: v.length, tr: 0 };
  const mean = s / n, idx = v.map((_, i) => i), tr = pearson(idx, v).r; let sx = 0, sxx = 0, sxy = 0; v.forEach((x, i) => { if (x === null) return; sx += i; sxx += i * i; sxy += i * x; }); const den = n * sxx - sx * sx, k = den ? (n * sxy - sx * s) / den : 0, a = (s - k * sx) / n;
  const sorted = a => a.filter(x => x !== null).sort((p, q) => p - q), out = []; let e = v; if (timed && n >= 12) e = v.map((x, i) => x === null ? null : x - quant(sorted(v.slice(Math.max(0, i - 4), i + 5)), .5)); // avstand fra naboene
  const srt = sorted(e), q1 = quant(srt, .25), q3 = quant(srt, .75), w = q3 - q1, md = quant(srt, .5), far = timed ? 3 : 2.2; if (n >= 8 && w > 0) e.forEach((x, i) => { if (x !== null && (x < q1 - far * w || x > q3 + far * w)) out.push([i, Math.abs(x - md) / w]); }); out.sort((p, q) => q[1] - p[1]);
  return { n, mean, lo, hi, il, ih, tr, from: a, to: a + k * (v.length - 1), out: out.map(o => o[0]), miss: v.length - n, timed: !!timed && n >= 12 };
}
function ticks(lo, hi, m = 4) { if (hi - lo < 1e-9) { const p = Math.abs(hi) * .5 || 1; lo -= p; hi += p; } if (lo > 0 && lo < hi * .72) lo = 0; if (hi < 0 && hi > lo * .72) hi = 0; const raw = (hi - lo) / m, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw * .98) || p * 10, a = Math.floor(lo / st + 1e-9) * st, b = Math.ceil(hi / st - 1e-9) * st, t = []; for (let v = a, i = 0; v <= b + st * .01 && i < 12; i++, v = a + i * st) t.push(+v.toPrecision(10)); return { lo: a, hi: Math.max(b, a + st), t }; }
function seriate(cols) { // sett kolonner som følger hverandre ved siden av hverandre
  const n = cols.length, R = cols.map(a => cols.map(b => pearson(a.v, b.v).r)); if (n < 3) return { order: cols.map((_, i) => i), R }; let bi = 0, bj = 1; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.abs(R[i][j]) > Math.abs(R[bi][bj])) { bi = i; bj = j; } const o = [bi, bj];
  while (o.length < n) { let b = -1, k = 0, front = false; for (let c = 0; c < n; c++) if (!o.includes(c)) for (const f of [true, false]) { const v = Math.abs(R[c][f ? o[0] : o[o.length - 1]]); if (v > b) { b = v; k = c; front = f; } } front ? o.unshift(k) : o.push(k); } return { order: o, R };
}
function example() { // laget tall for en tenkt hytte, uke for uke
  const q = rng('hytta'), g = () => q() + q() + q() - 1.5, rows = []; for (let i = 0; i < 52; i++) { const day = Date.UTC(2025, 0, 6) / 864e5 + i * 7, s = Math.cos((i - 28) / 52 * 6.2832), temp = 6 + 12.5 * s + g() * 3.2, power = Math.max(9, 74 - 3.1 * temp + g() * 9), wood = Math.max(0, 5.4 - .36 * temp + g() * 1.3), rain = Math.max(0, 26 - 9 * Math.cos(i / 52 * 12.57 + 1) + g() * 19), birds = Math.max(0, 9 + i * .42 + g() * 6); rows.push([day, temp, i === 29 ? 118 : power, wood, i === 17 || i === 18 ? null : rain, birds, i < 8 || i > 46 ? 'vinter' : i < 21 ? 'vår' : i < 34 ? 'sommer' : 'høst']); }
  const col = (name, unit, k, d) => ({ name, unit, v: rows.map(r => r[k] === null ? null : +r[k].toFixed(d)) }); return { name: 'Et år på hytta', example: true, timed: true, dated: true, n: 52, labels: rows.map(r => dateText(r[0])), cols: [col('Temperatur', '°C', 1, 1), col('Strøm', 'kWh', 2, 0), col('Ved', 'sekker', 3, 1), col('Nedbør', 'mm', 4, 0), col('Fugler på brettet', 'talt', 5, 0)], cat: { name: 'Årstid', keys: ['vinter', 'vår', 'sommer', 'høst'], v: rows.map(r => r[6]) } };
}

/* ---------- former ---------- */
function brush() {
  const p = [], c = [], i = []; const b = { p, c, i, v(x, y, z, k) { p.push(x, y, z); c.push(k[0], k[1], k[2]); return p.length / 3 - 1; } };
  b.rings = (x, z, list, n, twist = 0, close = false) => { // [[y, r, farge], ...] nedenfra og opp
    const id = list.map(([y, r, k], j) => { const o = []; for (let a = 0; a < n; a++) { const t = (a + twist + j * .5) / n * 6.2832; o.push(b.v(x + Math.cos(t) * r, y, z + Math.sin(t) * r, k)); } return o; });
    for (let j = 0; j < id.length - 1; j++) for (let a = 0; a < n; a++) { const d = (a + 1) % n; i.push(id[j][a], id[j + 1][a], id[j][d], id[j][d], id[j + 1][a], id[j + 1][d]); }
    if (close) { const [y, , k] = list[0], m = b.v(x, y + .02, z, k); for (let a = 0; a < n; a++) i.push(m, id[0][a], id[0][(a + 1) % n]); }
  };
  return b;
}
const BARK = ['#6b4a36', '#f2eee3', '#a8593a', '#6f5b4b', '#7d5a45', '#5d5048'].map(L);
function tree(b, kind, x, z, h, R, col, q) { // toppen av treet er nøyaktig verdien
  h = Math.max(.07, h); const dark = mx(col, [.01, .03, .03], .5), lite = mx(col, [.95, .9, .62], .3), tw = q() * 6, k = .9 + q() * .2, tr = Math.min(.055, R * .2), bark = BARK[kind], cr = (y0, prof, n = 7) => b.rings(x, z, prof.map(([t, r]) => [mix(y0, h, t), R * k * r, mx(dark, lite, clamp(t * 1.05 + (q() - .5) * .25, 0, 1))]), n, tw, true);
  const trunk = y => b.rings(x, z, kind === 1 ? [[0, tr * 1.1, bark], [y * .3, tr, mx(bark, [.02, .02, .02], .65)], [y * .34, tr, bark], [y * .7, tr * .9, mx(bark, [.02, .02, .02], .5)], [y, tr * .8, bark]] : [[0, tr * 1.3, mx(bark, [0, 0, 0], .3)], [y, tr * .8, bark]], 5, tw);
  if (kind === 0) { trunk(h * .3); const n = h < .5 ? 2 : 4; for (let j = 0; j < n; j++) { const a = h * (.1 + .72 * j / n), e = j === n - 1 ? h : h * (.1 + .72 * (j + 1) / n + .2), r = R * k * (1.05 - .7 * j / n); b.rings(x, z, [[a, r, mx(dark, lite, .1 + .2 * j / n)], [mix(a, e, .55), r * .42, mx(dark, col, .7)], [e, .004, lite]], 7, tw + j, true); } }
  else if (kind === 1) { trunk(h * .55); cr(h * .24, [[0, .12], [.16, .72], [.42, .95], [.7, .62], [.9, .25], [1, .01]]); }
  else if (kind === 2) { trunk(h * .8); cr(h * .5, [[0, .2], [.12, .95], [.34, .5], [.42, .8], [.66, .4], [.74, .55], [1, .01]]); }
  else if (kind === 3) { trunk(h * .5); cr(h * .34, [[0, .2], [.2, .86], [.5, 1.02], [.78, .8], [.94, .4], [1, .02]], 8); }
  else if (kind === 4) { trunk(h * .2); cr(h * .06, [[0, .3], [.16, .62], [.4, .66], [.7, .42], [.9, .16], [1, .01]]); }
  else { trunk(h * .9); for (const [a, r] of [[.3, 1], [.52, .82], [.73, .6]]) b.rings(x, z, [[h * a, R * k * r, dark], [h * (a + .1), R * k * r * .7, col], [h * (a + .27), .004, lite]], 7, tw + a * 9, true); }
}

let S = null;
const zOf = (s, x) => s + BEND * (x - X0) ** 2;
function height(x, z) { // terrassene i skogen
  const R = S.rows; if (!R.length) return 0; const s = z - BEND * (x - X0) ** 2, last = R[R.length - 1]; let h = 0;
  if (s > R[0].s + .8) h = R[0].y * (1 - smooth(R[0].s + .8, R[0].s + 2.8, s)); else if (s < last.s - 1.3) h = last.y * (1 - smooth(last.s - 1.3, last.s - 9.5, s)); else { h = last.y; for (let k = 0; k < R.length - 1; k++) if (s >= R[k + 1].s) { h = mix(R[k].y, R[k + 1].y, 1 - smooth(R[k + 1].s + .75, R[k].s - .7, s)); if (s > R[k].s - .7) h = R[k].y; break; } }
  return h * (1 - smooth(13.3, 21, Math.abs(x - X0)));
}
const trail = z => Math.sin((27 - z) * .24) * 1.4;
function land(w) {
  const nx = 101, nz = 109, [W, , D] = w.size, H = new Float32Array(nx * nz), p = [], c = [], id = [], g1 = L('#748f58'), g2 = L('#4a6f4e'), g3 = L('#a2a76a'), path = L('#c4ae86'), q = rng(5), N = Array.from({ length: 400 }, q);
  const noise = (x, z) => { const a = Math.floor(x), b = Math.floor(z), u = smooth(0, 1, x - a), v = smooth(0, 1, z - b), f = (i, j) => N[((i * 7 + j * 31) % 400 + 400) % 400]; return mix(mix(f(a, b), f(a + 1, b), u), mix(f(a, b + 1), f(a + 1, b + 1), u), v); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = (i / (nx - 1) - .5) * W, z = (j / (nz - 1) - .5) * D, h = height(x, z); H[j * nx + i] = h; p.push(x, h, z); const n = noise(x * .3, z * .3) * .65 + noise(x * 1.1 + 9, z * 1.1) * .35; let k = mx(g2, g1, clamp(n * 1.5 - .1, 0, 1)); k = mx(k, g3, smooth(.6, .95, n) * .55 + h * .02);
    const px = z > 9 ? trail(z) : 99, dp = Math.abs(x - px); k = mx(k, path, (1 - smooth(.5, 1.3, dp)) * .4 * smooth(S.rows[0].s + 1, S.rows[0].s + 2.4, z));
    for (const r of S.rows) { const ds = Math.abs(z - zOf(r.s, x)), dx = Math.abs(x - X0) - r.half - .5; if (ds < .8 && dx < .6) k = mx(k, mx(L('#8d7450'), r.lin, .12), (1 - smooth(.35, .8, ds)) * (1 - smooth(0, .6, dx)) * .62); } c.push(...k);
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d = a + nx; id.push(a, d, b, b, d, d + 1); } w.ground({ w: W, d: D, nx, nz, heights: H }); if (S.ground) S.ground.remove(); S.ground = w.mesh({ positions: p, indices: id, colors: c, cast: false });
  { const b = brush(), e = rng(3), z1 = zOf(S.rows[0].s, 0) + 1.1; let last = null; for (let i = 0; i <= 60; i++) { const z = mix(27, z1, i / 60), x = trail(z), wd = .5 + e() * .12 + (i > 50 ? (i - 50) * .05 : 0), sh = mx(path, L('#efe0bd'), e() * .6), a = [-wd, -wd * .3, wd * .35, wd + e() * .08].map((o, k) => b.v(x + o, height(x + o, z) + .035 - (k % 3 ? 0 : .03), z, k % 3 ? sh : mx(sh, L('#8f8a58'), .45))); if (last) for (let k = 0; k < 3; k++) b.i.push(last[k], last[k + 1], a[k], a[k], last[k + 1], a[k + 1]); last = a; } if (S.trail) S.trail.remove(); S.trail = w.mesh({ positions: b.p, colors: b.c, indices: b.i, cast: false }); }
  const f = rng(77), far = x => S.rows.every(r => Math.abs(x[1] - zOf(r.s, x[0]) - .1) > 1 || Math.abs(x[0] - X0) > r.half + .8), spot = front => { for (let k = 0; k < 9; k++) { const a = front ? [(f() - .5) * 24, 14.5 + f() * 11] : [(f() - .5) * (W - 1), (f() - .5) * (D - 1)]; if (far(a) && Math.abs(a[0] - trail(a[1])) > .8) return a; } return [-22, -20]; };
  for (let i = 0; i < 300; i++) { const [x, z] = spot(i % 5 < 2), hue = 84 + f() * 26, l = .36 + f() * .12; for (let k = 0; k < 6; k++) { const a = x + (f() - .5) * .34, c = z + (f() - .5) * .34, h = .09 + f() * .15; S.grass.at(i * 6 + k, { pos: [a, height(a, c) + h * .42, c], size: [.028 + f() * .02, h, .12], rot: [0, (f() - .5) * 1.6, (f() - .5) * .5], color: hsl(hue + f() * 8, .3, l + f() * .06) }); } } // gress og hvitveis i klynger
  for (let i = 0; i < 130; i++) { const [x, z] = spot(i % 5 < 3); for (let k = 0; k < 7; k++) { const a = x + (f() - .5) * 1.5, b = z + (f() - .5) * 1.5, s = .055 + f() * .05; S.bloom.at(i * 7 + k, { pos: [a, height(a, b) + .13 + f() * .05, b], size: s, rot: [-1.15 + f() * .4, (f() - .5) * .8, 0], color: f() < .8 ? '#fdfaf2' : '#f2d06a' }); } }
}

/* ---------- bygg skogen fra en tabell ---------- */
function build(w, table) {
  S.table = table; for (const h of S.bag) h.remove(); S.bag = []; const keep = h => (S.bag.push(h), h); S.near = -1; S.tag.visible(false); S.ring.visible(false);
  const all = table.cols, first = S.page * MAXC % all.length, use = all.slice(first, first + MAXC), idx = []; for (let i = 0; i < table.n; i++) if (!S.filter || table.cat && table.cat.v[i] === S.filter) idx.push(i); const cols = use.map((c, k) => ({ ...c, src: c, v: idx.map(i => c.v[i]), pal: PAL[k % PAL.length], kind: k % 6 }));
  const { order, R } = seriate(cols), m = cols.length, size = Math.max(1, Math.ceil(idx.length / MAXT)), T = Math.max(1, Math.ceil(idx.length / size)), step = Math.min(1.7, HALF * 2 / T), H = [0, 5, 4.3, 3.8, 3.4, 3.2, 3][m]; S.step = step; S.T = T; S.bin = size; S.H = H;
  S.labels = Array.from({ length: T }, (_, t) => { const a = table.labels[idx[t * size]], b = table.labels[idx[Math.min(idx.length - 1, t * size + size - 1)]]; return size > 1 && a !== b ? `${a} til ${b}` : a; });
  const gaps = []; for (let k = 0; k < m - 1; k++) gaps.push(3.7 + 2.1 * (1 - Math.abs(R[order[k]][order[k + 1]]))); const tot = gaps.reduce((a, b) => a + b, 0), fit = tot > 22 ? 22 / tot : 1; let s = m < 3 ? 9 : 12.2, y = .5;
  S.rows = order.map((ci, k) => { if (k) { s -= gaps[k - 1] * fit; y += gaps[k - 1] * fit * .46; } const c = cols[ci], st = stats(c.v, table.timed), fullSt = S.filter ? stats(c.src.v) : st, ax = ticks(fullSt.lo, fullSt.hi, m > 3 ? 3 : 4), vals = Array.from({ length: T }, (_, t) => { let n = 0, u = 0; for (let i = t * size; i < Math.min(c.v.length, (t + 1) * size); i++) if (c.v[i] !== null) { n++; u += c.v[i]; } return n ? u / n : null; }); return { c, ci, st, ax, vals, s, y, half: step * T / 2, lin: L(c.pal), grow: 0, delay: k * .16 }; });
  land(w); const X = t => X0 + (t - (T - 1) / 2) * step, yOf = (r, v) => (v - r.ax.lo) / (r.ax.hi - r.ax.lo) * H; S.X = X; S.yOf = yOf;
  S.rows.forEach((r, k) => {
    const q = rng(r.c.name + k), b = brush(), rad = clamp(step * .62, .17, .62), sz = 1 + k * .07; r.vals.forEach((v, t) => { const x = X(t), z = zOf(0, x) + (q() - .5) * .16; if (v === null) b.rings(x, z, [[0, .1, L('#8f7a63')], [.1, .09, L('#cbb694')], [.101, .002, L('#dccaa6')]], 7); else tree(b, r.c.kind, x, z, yOf(r, v), rad, mx(r.lin, L('#e9d9a0'), q() * .14), q); });
    r.mesh = keep(w.mesh({ positions: b.p, indices: b.i, colors: b.c, pos: [0, r.y, r.s], scale: [1, .01, 1] }).onClick(at => pick(w, k, at)));
    for (const v of r.ax.t) { const y0 = r.y + yOf(r, v), zero = Math.abs(v) < 1e-9 && r.ax.lo < 0, pts = Array.from({ length: 15 }, (_, i) => { const x = X0 - r.half - .5 + (r.half * 2 + 1) * i / 14; return [x, y0 + .01, zOf(r.s, x) - .3]; }); keep(w.line({ points: pts, color: zero ? '#a04a2c' : '#5f7468', opacity: zero ? .95 : .5 })); for (const e of [-1, 1]) { const x = X0 + e * (r.half + .62); keep(w.text({ text: show(v), size: .22 * sz, color: INK, align: e < 0 ? 'right' : 'left', pos: [x, y0, zOf(r.s, x) - .28], weight: 650 })); } }
    for (const e of [-1, 1]) { const x = X0 + e * (r.half + .5); keep(w.cyl({ r: .028, h: H + .1, seg: 8, color: '#e9dfc8', pos: [x, r.y + H / 2, zOf(r.s, x) - .3] })); }
    const name = r.c.name + (r.c.unit ? ` (${r.c.unit})` : ''), fs = .33 * sz, bw = Math.max(1.5, name.length * fs * .7 + .4), sx = X0 - r.half + (m > 2 ? Math.max(1.2, 3.6 - k * .8) : .6) + bw / 2, szz = zOf(r.s, sx) + .92, sy = height(sx, szz) + .36 * sz, tilt = -.16; keep(w.box({ size: [bw, .56 * sz, .07], color: r.c.pal, rough: .75, pos: [sx, sy, szz], rot: [tilt, 0, 0] }).onClick(() => take(w, r))); keep(w.text({ text: name, size: fs, color: '#fffaf0', weight: 700, pos: [sx, sy + .012, szz + .045], rot: [tilt, 0, 0] })); for (const e of [-.38, .38]) keep(w.box({ size: [.07, .6, .05], color: '#7a5f45', pos: [sx + bw * e, sy - .4, szz - .03] }));
    r.small = []; const tiny = h => (r.small.push(keep(h)), h); tiny(w.text({ text: `snitt ${show(r.st.mean)} · ${size > 1 ? `ett tre = ${size} rader` : `${r.st.n} tall`}${r.st.miss ? ` · ${r.st.miss} mangler` : ''}`, size: .15 * sz, color: INK, align: 'left', pos: [sx + bw / 2 + .22, sy - .02, szz], rot: [tilt, 0, 0], weight: 600, visible: false }));
    for (const t of T > 2 ? [Math.floor(T / 2), T - 1] : [T - 1]) { const x = X(t); tiny(w.text({ text: S.labels[t].split(' til ')[0], size: .15 * sz, color: INK, pos: [x, height(x, zOf(r.s, x) + .7) + .14, zOf(r.s, x) + .72], rot: [-.5, 0, 0], visible: false })); }
    const best = r.vals.reduce((a, v, t) => v !== null && (a < 0 || v > r.vals[a]) ? t : a, -1); r.best = best; if (best >= 0) { r.bird = bird(w, r.c.pal); keep(r.bird); r.bx = X(best); r.bz = zOf(r.s, r.bx); r.by = r.y + yOf(r, r.vals[best]); r.top = keep(w.text({ text: show(r.vals[best]), size: .3 * sz, color: INK, weight: 700, pos: [r.bx, r.by + .56 * sz, r.bz], visible: false })); }
  });
  paths(w, keep, R, order); clearings(w, keep, use); board(w, R, cols, order); S.more.visible(all.length > MAXC); S.name.text(cut(table.name, 34)); S.mark.visible(!!table.example); S.markT.visible(!!table.example);
}
function bird(w, col) { // sitter på det høyeste treet i rekka
  const b = brush(), c = L('#33424a'), br = mx(L(col), [1, .9, .7], .35), n = 8; b.rings(0, 0, [[0, .02, br], [.035, .06, br], [.09, .075, mx(br, c, .4)], [.14, .05, c], [.17, .052, c], [.21, .035, c], [.228, .003, c]], n); const f = (...q) => { const o = q.map(v => b.v(v[0], v[1], v[2], v[3])); b.i.push(o[0], o[1], o[2], o[0], o[2], o[1]); }; f([-.03, .1, -.05, c], [.03, .1, -.05, c], [0, .05, -.2, c]); f([-.012, .185, .045, L('#e0a03a')], [.012, .185, .045, L('#e0a03a')], [0, .178, .09, L('#e0a03a')]); return w.mesh({ positions: b.p, colors: b.c, indices: b.i, double: true, pos: [0, 9, 0], scale: 1.5 });
}
function paths(w, keep, R, order) { // stier mellom kolonner som følger hverandre
  const L0 = S.rows, pairs = []; for (let i = 0; i < L0.length; i++) for (let j = i + 1; j < L0.length; j++) { const r = R[order[i]][order[j]]; if (j === i + 1 || Math.abs(r) >= .5) pairs.push({ i, j, r }); } pairs.sort((a, b) => (b.j === b.i + 1) - (a.j === a.i + 1) || Math.abs(b.r) - Math.abs(a.r)); const b = brush(), used = [], up = (i, j, l) => { const P = b.p, q = (P[j * 3 + 2] - P[i * 3 + 2]) * (P[l * 3] - P[i * 3]) - (P[j * 3] - P[i * 3]) * (P[l * 3 + 2] - P[i * 3 + 2]); q > 0 ? b.i.push(i, j, l) : b.i.push(i, l, j); };
  for (const [pi, { i, j, r }] of pairs.slice(0, 8).entries()) { const lift = .16 - pi * .013;
    const wd = .16 + .5 * Math.abs(r), x0 = X0 + HALF + 1.7, bulge = Math.min(5.6, .6 + (j - i) * 1.7), k = r >= 0 ? L('#e2c48a') : L('#7f9fb6'), n = 26; let prev = null, mid = null; const at = t => { const x = x0 + bulge * Math.sin(Math.PI * t), z = zOf(mix(L0[i].s, L0[j].s, t), x); return [x, z]; };
    for (let q = 0; q <= n; q++) { const t = q / n, [x, z] = at(t), [x2, z2] = at(t + .02), [x1, z1] = at(t - .02), l = Math.hypot(x2 - x1, z2 - z1) || 1, nx = -(z2 - z1) / l * wd / 2, nz = (x2 - x1) / l * wd / 2, sh = mx(k, [1, 1, 1], q % 2 ? .12 : 0), a = b.v(x + nx, height(x + nx, z + nz) + lift, z + nz, sh), c = b.v(x - nx, height(x - nx, z - nz) + lift, z - nz, sh); if (prev) { up(prev[0], prev[1], a); up(prev[1], c, a); } prev = [a, c]; if (q === n / 2) mid = [x, z]; }
    let [x, z] = mid; for (const u of used) if (Math.abs(u[0] - x) < 1.5 && Math.abs(u[1] - z) < 2) x = u[0] + 1.6; x = Math.min(x, 23.6); used.push([x, z]); const y = height(x, z), sz = 1 + i * .08; keep(w.lathe({ points: [[0, .5], [.2, .48], [.3, .3], [.34, .05], [.36, 0]].reverse(), seg: 9, flat: true, color: r >= 0 ? '#d9b877' : '#7393aa', pos: [x, y - .02, z], scale: [1.5 * sz, 1.3 * sz, .8 * sz] })); keep(w.text({ text: (r < 0 ? '−' : '+') + Math.abs(r).toFixed(2).replace('.', ','), size: .27 * sz, color: '#1f2a26', weight: 750, pos: [x, y + .3 * sz, z + .31 * sz], rot: [-.15, 0, 0] }));
    if (Math.abs(r) >= .5) keep(w.text({ text: r > 0 ? 'følger hverandre' : 'går motsatt vei', size: .14 * sz, color: INK, weight: 600, pos: [x, y + .84 * sz, z] }));
  }
  if (b.i.length) keep(w.mesh({ positions: b.p, colors: b.c, indices: b.i, cast: false }));
}
const SPOTS = [[6.6, 18.4], [10.1, 17], [13.8, 17.2], [17.3, 18.6], [20.3, 21], [14.6, 21.4]];
function clearings(w, keep, use) { // én lysning per kategori, med snittet av hver kolonne som små trær
  const c = S.table.cat; if (!c) return; c.keys.forEach((k, q) => {
    const [x, z] = SPOTS[q], ids = c.v.map((v, i) => v === k ? i : -1).filter(i => i >= 0), on = S.filter === k, b = brush(), rn = rng(k), n = use.length; b.rings(0, 0, [[.0, 1.5, L('#8fae60')], [.05, 1.42, L(on ? '#f3c75a' : '#e6dcae')], [.055, .004, L(on ? '#f7dc8c' : '#efe8c6')]], 26);
    use.forEach((u, i) => { const v = ids.map(j => u.v[j]).filter(a => a !== null); if (!v.length) return; const st = stats(u.v), ax = ticks(st.lo, st.hi), m = v.reduce((a, e) => a + e, 0) / v.length; tree(b, i % 6, (i - (n - 1) / 2) * Math.min(.5, 2.1 / n), -.25, (m - ax.lo) / (ax.hi - ax.lo) * 1.35, .2, L(PAL[i % PAL.length]), rn); });
    const yaw = Math.atan2(-x, 27 - z) * .8, hit = () => { S.filter = S.filter === k ? null : k; w.play([{ n: 67, b: .3 }, { n: S.filter ? 74 : 62, b: .6 }], { wave: 'marimba', gain: .4 }); w.say(S.filter ? `Viser bare «${cut(k, 24)}» (${ids.length} av ${S.table.n} rader). Klikk igjen for å vise alt.` : 'Viser alle radene igjen.'); build(w, S.table); }, g = keep(w.group({ pos: [x, .02, z], rot: [0, yaw, 0] }));
    keep(w.mesh({ positions: b.p, indices: b.i, colors: b.c, parent: g }).onClick(hit)); const s = `${cut(k, 16)}`, bw = Math.max(1, s.length * .145 + .34); keep(w.box({ size: [bw, .36, .06], color: on ? '#c98a1f' : '#6d5a45', pos: [0, .3, .95], rot: [-.35, 0, 0], parent: g }).onClick(hit)); keep(w.text({ text: s, size: .2, color: '#fffaf0', weight: 700, pos: [0, .315, .992], rot: [-.35, 0, 0], parent: g })); keep(w.text({ text: `${ids.length} rader`, size: .12, color: INK, pos: [0, .09, 1.24], rot: [-.9, 0, 0], parent: g, weight: 600 }));
  });
}
function board(w, R, cols, order) { // sanne funn, regnet ut fra alle radene som vises
  const t = S.table, U = c => c.unit && c.unit.length < 9 ? (c.unit === '%' ? ' %' : ' ' + c.unit) : '', idx = []; for (let i = 0; i < t.n; i++) if (!S.filter || t.cat.v[i] === S.filter) idx.push(i); const lab = i => (t.dated ? '' : 'ved ') + t.labels[idx[i]].replace(/\s+/g, ' '), rows = S.rows.map(r => ({ c: r.c, st: r.st })).filter(r => r.st.n), out = [];
  const lead = rows.find(r => r.c.src === t.cols[S.page * MAXC % t.cols.length]) || rows[0]; if (lead) out.push(lead.st.hi - lead.st.lo < 1e-12 ? `${lead.c.name} er alltid ${show(lead.st.lo)}${U(lead.c)}.` : `${lead.c.name} er høyest ${lab(lead.st.ih)}: ${show(lead.st.hi)}${U(lead.c)}, og lavest ${lab(lead.st.il)}: ${show(lead.st.lo)}${U(lead.c)}.`);
  const tr = rows.filter(r => r.st.n >= 8).sort((a, b) => Math.abs(b.st.tr) - Math.abs(a.st.tr))[0]; if (tr) out.push(Math.abs(tr.st.tr) >= .4 ? `${tr.c.name} går ${tr.st.tr > 0 ? 'oppover' : 'nedover'}: trendlinja går fra ${show(tr.st.from)} til ${show(tr.st.to)}${U(tr.c)}.` : 'Ingen av kolonnene har en tydelig trend.');
  let bi = -1, bj = 0, b = 0; for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) if (Math.abs(R[i][j]) > Math.abs(b)) { b = R[i][j]; bi = i; bj = j; } if (bi >= 0) out.push(Math.abs(b) >= .3 ? `${cols[bi].name} og ${cols[bj].name} henger mest sammen (${b < 0 ? '−' : '+'}${Math.abs(b).toFixed(2).replace('.', ',')}). ${b > 0 ? 'De går opp og ned sammen.' : 'Når den ene går opp, går den andre ned.'}` : 'Ingen av kolonnene følger hverandre tydelig.');
  const od = rows.filter(r => r.st.out.length).sort((a, c) => a.st.out.length - c.st.out.length)[0]; if (od) out.push(`${od.st.timed ? 'Skiller seg ut fra naboene' : 'Skiller seg ut'}: ${od.c.name} ${show(od.c.v[od.st.out[0]])}${U(od.c)} ${lab(od.st.out[0])}${od.st.out.length > 1 ? `, og ${od.st.out.length - 1} til` : ''}.`); else if (rows.length) out.push('Ingen verdier skiller seg kraftig ut.');
  const miss = rows.filter(r => r.st.miss); if (miss.length) out.push(`Mangler tall, vist som stubber: ${miss.map(r => `${r.c.name} (${r.st.miss})`).slice(0, 3).join(', ')}.`); if (t.note) out.push(t.note); S.found = out;
  const ls = out.slice(0, 6).map(s => wrap(s, 49)), H = l => (l.length * 1.24 + .2) * .119 / .72, gap = clamp((2.36 - ls.reduce((a, l) => a + H(l), 0)) / Math.max(1, ls.length - 1), -.02, .09); let yy = 2.92; S.facts.forEach((h, i) => { const l = ls[i] || [' ']; h.text(l.join('\n')).visible(!!ls[i]); h.pos(-2.02, yy - H(l) / 2, .06); yy -= H(l) + gap; }); S.sub.text(`${idx.length} rader${S.filter ? ` («${cut(S.filter, 16)}»)` : ''} · ${t.cols.length > MAXC ? `viser ${cols.length} av ${t.cols.length}` : cols.length} tallkolonne${t.cols.length === 1 ? '' : 'r'}`);
}

const wrap = (s, n) => { const o = ['']; for (const q of s.split(' ')) (o[o.length - 1] + ' ' + q).length > n && o[o.length - 1] ? o.push(q) : o[o.length - 1] += (o[o.length - 1] ? ' ' : '') + q; return o; };

/* ---------- bruk ---------- */
function point(w, k, t, quiet) { // vis verdien på ett tre
  const r = S.rows[k]; if (!r || t < 0 || t >= S.T) return; const v = r.vals[t], x = S.X(t), z = zOf(r.s, x), y = r.y + (v === null ? .2 : S.yOf(r, v)); const s = `${S.labels[t]}: ${v === null ? 'mangler' : show(v) + (r.c.unit ? ' ' + r.c.unit : '')}`, bw = s.length * .122 + .3;
  S.tagB.set({ size: [bw, .34, .03] }); S.tagT.text(s); S.tag.pos(x, y + .42, z + .05).visible(true); S.ring.pos(x, r.y + .04, z).visible(true); S.tagAt = [x, z, S.w.t]; if (v !== null) w.play([{ n: scale(clamp((v - r.ax.lo) / (r.ax.hi - r.ax.lo), 0, 1)), b: .4 }], { wave: 'marimba', gain: quiet ? .22 : .5, pos: [x, y, z] });
}
const scale = u => { const k = Math.round(u * 14); return 53 + 12 * Math.floor(k / 5) + SCALES.dur[k % 5]; };
function pick(w, k, at) { const t = clamp(Math.round((at[0] - X0) / S.step + (S.T - 1) / 2), 0, S.T - 1); S.near = k * 1000 + t; point(w, k, t); }
function take(w, r) { // kolonnen blir en ting
  const v = r.c.v.filter(x => x !== null); if (v.length < 2) { w.say('Denne kolonnen har for få tall til å bæres.'); return; } const series = v.length > 4096 ? resample(v, 4096) : v, u = r.c.unit ? ' ' + r.c.unit : '', x = X0 - r.half + 1, z = zOf(r.s, x) + 1.7;
  const g = w.thing({ name: r.c.name + (S.filter ? `, ${cut(S.filter, 14)}` : ''), facets: { series: series.map(n => +n.toPrecision(8)), number: +r.st.mean.toPrecision(6), text: `${r.c.name}: ${v.length} tall, snitt ${show(r.st.mean)}${u}, fra ${show(r.st.lo)} til ${show(r.st.hi)}${u}. Fra ${S.table.example ? 'eksempelet ' : ''}«${cut(S.table.name, 40)}».`, color: r.c.pal }, pos: [x, height(x, z) + 1.15, z], from: r.c.src.from || S.from || undefined });
  S.made.push(g); if (S.made.length > 8) w.unthing(S.made.shift()); w.play([60, 64, 67, 72].map(n => ({ n, b: .25 })), { wave: 'pluck', gain: .5 }); w.say(`«${r.c.name}» er blitt en ting. Klikk på den for å ta den med.`);
}
async function open(w) {
  const f = await w.file({ accept: '.csv,.tsv,.txt,text/csv,text/plain' }); if (!f) return; if (!f.text) { w.say('Den filen har ingen tekst jeg kan lese. Prøv en CSV-fil.'); return; } const t = readTable(f.name || 'Fil', f.text); if (!t) { w.say('Jeg fant ingen tall i den filen.'); return; } load(w, t); if (f.text.length < 250000) w.save({ name: t.name, text: f.text }); w.say(`${t.n} rader og ${t.cols.length} tallkolonne${t.cols.length === 1 ? '' : 'r'} er plantet.`);
}
function load(w, t, from = null) { S.filter = null; S.page = 0; S.from = from; build(w, t); w.play([55, 62, 67, 71, 74].map(n => ({ n, b: .3 })), { wave: 'marimba', gain: .4 }); }

room({
  id: 'data', name: 'Dataskogen', about: 'Gi skogen en tabell, og gå tur i tallene.', size: [50, 16, 54], accent: '#5f8f6b',
  setup(w) {
    S = { w, bag: [], rows: [], made: [], page: 0, filter: null, near: -1, table: null, from: null, tagAt: null, ground: null, last: 0 };
    w.env({ sky: ['#93c6dc', '#fff2dc'], ambient: ['#f4f8f2', .6], sun: { dir: [-.6, .62, .55], color: '#ffe2b4', intensity: .98 }, floor: { kind: 'grass', color: '#7d9a66' }, walls: null, ceiling: null, fog: ['#eaf0e6', 55, 330] });
    // fjell i det fjerne, lag på lag
    for (const [z, h, c, sd] of [[-120, 52, '#b4ccd8', 3], [-92, 30, '#92b3b8', 8], [-68, 15, '#769f8c', 15]]) { const q = rng(sd), b = brush(), n = 70, a = [q() * 6, q() * 6, q() * 6]; for (let i = 0; i <= n; i++) { const x = (i / n - .5) * 330, y = h * (.5 + .28 * Math.sin(i * .21 + a[0]) + .16 * Math.sin(i * .53 + a[1]) + .07 * Math.sin(i * 1.37 + a[2]) + q() * .035); b.v(x, -2, z, mx(L(c), L('#f4efdc'), .55)); b.v(x, y, z - 6, L(c)); if (i) { const k = i * 2; b.i.push(k - 2, k, k - 1, k - 1, k, k + 1); } } w.mesh({ positions: b.p, colors: b.c, indices: b.i, cast: false }); }
    // to høye bjørkestammer rammer inn bildet
    { const b = brush(), k = L('#f4efe4'), d = L('#4b4640'), leaf = w.instances({ shape: 'disc', count: 4 * 26 * 14 }); let n = 0; for (const [x, z] of [[-9.3, 17.7], [-11.2, 16.2], [10.6, 16.2], [22.6, 12.4]]) { const q = rng(x), l = [], r = .15 + q() * .07; for (let y = -.3; y < 15; y += .42 + q() * .5) { l.push([y, r * (1 - y / 26), k]); if (q() < .5) l.push([y + .05, r * (1 - y / 26), mx(k, d, .75)], [y + .1, r * (1 - y / 26), k]); } b.rings(x, z, l, 9, 0); for (let e = 0; e < 26; e++, n++) { const t = q() * 6.28, d = .3 + q() * 2.6, x1 = x + Math.cos(t) * d, z1 = z + Math.sin(t) * d, top = 6.4 + q() * 2.6, len = 1 + q() * 2.2; for (let k = 0; k < 14; k++) { const u = k / 13; leaf.at(n * 14 + k, { pos: [x1 + Math.sin(k * 1.7) * .1 + u * .15, top - u * len, z1 + Math.cos(k * 2.3) * .1], size: [.13 - u * .05, .17 - u * .06, 1], rot: [q() * 1.2 - .6, q() * 3, q() * 1.2], color: hsl(70 + q() * 22, .46, .5 + q() * .14) }); } } w.block({ x, z, r: r + .1 }); } w.mesh({ positions: b.p, colors: b.c, indices: b.i }); }
    // «Hva ser jeg?»
    { const g = w.group({ pos: [-6.5, 0, 16], rot: [0, .5, 0] }), put = o => ({ ...o, parent: g }); w.box(put({ size: [4.4, 3.2, .1], pos: [0, 2.05, 0], color: '#fbf6e8', rough: .9 })); for (const [x, y, a, b] of [[0, 3.7, 4.62, .11], [0, .42, 4.62, .11], [-2.25, 2.05, .11, 3.3], [2.25, 2.05, .11, 3.3]]) w.box(put({ size: [a, b, .18], pos: [x, y, 0], color: '#8a6a48' })); for (const x of [-1.9, 1.9]) w.box(put({ size: [.14, .5, .14], pos: [x, .15, 0], color: '#6d533a' }));
      w.text(put({ text: 'Hva ser jeg?', size: .33, color: '#24503f', weight: 750, align: 'left', pos: [-2.05, 3.38, .06] })); S.sub = w.text(put({ text: ' ', size: .125, color: '#5c6b60', align: 'left', pos: [-2.02, 3.06, .06], weight: 600 })); S.facts = Array.from({ length: 6 }, () => w.text(put({ text: ' ', size: .119, color: INK, align: 'left', pos: [-2.02, 2, .06], weight: 560 }))); w.block({ min: [-8.5, 15], max: [-4.5, 17.1] }); }
    // bordet med knappene
    { const T = -.62, g = w.group({ pos: [3.6, 0, 20.9], rot: [0, -.42, 0] }), put = o => ({ ...o, parent: g }); w.lathe(put({ points: [[.46, 0], [.32, .1], [.26, .4], [.28, .66], [.3, .7]], seg: 11, flat: true, color: '#8b6b4d' })); w.box(put({ size: [2.3, .84, .07], pos: [0, 1.02, 0], rot: [T, 0, 0], color: '#fbf6e8' })); w.box(put({ size: [2.42, .06, .12], pos: [0, .67, .25], rot: [T, 0, 0], color: '#8a6a48' })); S.name = w.text(put({ text: ' ', size: .13, color: '#24503f', weight: 750, pos: [0, 1.255, -.13], rot: [T, 0, 0], max: 2.3 }));
      w.button(put({ label: 'Åpne en fil', color: '#d98f2b', pos: [-.6, 1.06, .04], rot: [T, 0, 0], onClick: () => open(w) })); w.button(put({ label: 'Vis eksempelet', color: '#2f6b57', pos: [.5, 1.06, .04], rot: [T, 0, 0], onClick: () => { load(w, example()); w.save(null); } })); S.more = w.button(put({ label: 'Neste kolonner', color: '#4a7fa0', pos: [1.7, .95, .1], rot: [T, 0, 0], visible: false, onClick: () => { S.page++; if (S.page * MAXC >= S.table.cols.length) S.page = 0; build(w, S.table); } }));
      S.mark = w.box(put({ size: [.92, .23, .03], pos: [.98, 1.37, -.2], rot: [T, 0, -.07], color: '#f3c23c' })); S.markT = w.text(put({ text: 'eksempel', size: .13, color: '#3a2a08', weight: 750, pos: [.98, 1.385, -.18], rot: [T, 0, -.07] })); w.block({ x: 3.6, z: 20.9, r: .6 }); }
    S.tag = w.group({ visible: false }); S.tagB = w.box({ size: [2, .34, .03], color: '#fffaf0', parent: S.tag, pos: [0, 0, -.02], cast: false }); S.tagT = w.text({ text: ' ', size: .17, color: INK, weight: 700, parent: S.tag }); S.ring = w.torus({ r: .3, tube: .03, color: '#f3c23c', glow: .6, rot: [Math.PI / 2, 0, 0], visible: false });
    S.pollen = w.points({ count: 90, size: .07, soft: true, opacity: .75 }); const q = w.random; for (let i = 0; i < 90; i++) { S.pollen.data.set([(q() - .5) * 44, 1 + q() * 7, (q() - .5) * 46], i * 3); S.pollen.colors.set([1, .95, .72], i * 3); } S.pollen.touch(); S.pollen.touch('colors');
    S.grass = w.instances({ shape: 'blade', count: 1800, cast: false }); S.bloom = w.instances({ shape: 'disc', count: 910, cast: false });
    S.mist = w.points({ count: 46, size: 15, soft: true, opacity: .34 }); for (let i = 0; i < 46; i++) { S.mist.data.set([(q() - .5) * 150, 1 + q() * 5, -34 - q() * 40], i * 3); S.mist.colors.set([1, .98, .92], i * 3); } S.mist.touch(); S.mist.touch('colors');
    S.flock = Array.from({ length: 7 }, (_, i) => { const c = L('#3e525c'), m = w.mesh({ positions: [0, 0, .1, -.55, .14, -.1, 0, 0, -.12, .55, .14, -.1], indices: [0, 1, 2, 0, 2, 3], colors: [...c, ...c, ...c, ...c], double: true, cast: false, scale: 1.1 }); m.k = i; return m; });
    let t = null; if (w.saved && w.saved.text) try { t = readTable(w.saved.name, w.saved.text); } catch { t = null; } build(w, t || example());
  },
  update(w, t, dt) {
    for (const r of S.rows) if (r.grow < 1) { r.delay -= dt; if (r.delay > 0) continue; r.grow = Math.min(1, r.grow + dt / 1.3); const g = 1 - (1 - r.grow) ** 3; r.mesh.scale(1, Math.max(.01, g), 1); if (r.grow === 1 && r.top) r.top.visible(true); }
    S.rows.forEach((r, k) => { if (!r.bird) return; const g = 1 - (1 - r.grow) ** 3, hop = Math.max(0, Math.sin(t * 5 + k * 9)) * .05 * (Math.sin(t * .6 + k * 4) > .8 ? 1 : 0), fly = 1 - g; r.bird.set({ pos: [r.bx + fly * 7 * Math.sin(k + 2), mix(r.by + 5, r.by, g) + hop, r.bz + fly * 5], rot: [0, Math.sin(t * .4 + k * 2.1) * 1.1, 0] }); });
    for (const m of S.flock) { const a = t * .06 + m.k * .11 + (m.k % 2) * .05, R = 27 + m.k % 3 * 2.2, x = Math.cos(a) * R + 3, z = Math.sin(a) * R * .5 - 22, y = 12.5 + Math.sin(a * 3 + m.k) * 1.4 + m.k % 2; m.set({ pos: [x, y, z], rot: [0, Math.atan2(-Math.sin(a) * R, Math.cos(a) * R * .5), Math.sin(t * 7 + m.k * 2) * .18], scale: [1, 1 + Math.sin(t * 7 + m.k * 2) * 1.6, 1] }); }
    const d = S.pollen.data; for (let i = 0; i < 90; i++) { d[i * 3] += dt * (.25 + (i % 5) * .05); d[i * 3 + 1] += Math.sin(t * .7 + i) * dt * .12; if (d[i * 3] > 23) d[i * 3] = -23; } S.pollen.touch();
    const p = w.player; if (S.tagAt) S.tag.rot(0, Math.atan2(p.x - S.tagAt[0], p.z - S.tagAt[1]), 0); // les verdiene mens du går langs rekka
    if (t - (S.lod || 0) > .4) { S.lod = t; for (const r of S.rows) { const on = p.inside && Math.abs(p.z - zOf(r.s, p.x)) < 7.5; if (on !== r.on) { r.on = on; for (const h of r.small) h.visible(on); } } } // små tall vises først når du er nær
    if (p.inside && t - S.last > .11) { let b = -1, bd = 1.35; S.rows.forEach((r, k) => { const e = Math.abs(p.z - zOf(r.s, p.x) - .55); if (e < bd && Math.abs(p.x - X0) < r.half + .3) { bd = e; b = k; } }); if (b >= 0) { const i = clamp(Math.round((p.x - X0) / S.step + (S.T - 1) / 2), 0, S.T - 1), id = b * 1000 + i; if (id !== S.near) { S.near = id; S.last = t; point(w, b, i, true); } } else if (S.tagAt && t - S.tagAt[2] > 9) { S.tag.visible(false); S.ring.visible(false); S.tagAt = null; S.near = -1; } }
  },
  receive(w, thing) { // en ting blir en rekke. Flere ting på rad blir flere rekker, så de kan sammenlignes
    const text = thing.has('text') ? thing.as('text') : ''; if (text.split('\n').length > 3) { const t = readTable(thing.name, text); if (t && t.n > 2) { load(w, t, thing); w.say(`Teksten i «${cut(thing.name, 30)}» var en tabell. Nå er den plantet.`); return; } }
    const v = thing.as('series').slice(0, 4096), old = S.table && S.table.things ? S.table.cols.filter(c => c.id !== thing.id).slice(-(MAXC - 1)) : [], cols = [...old, { name: cut(thing.name || 'Ting', 26), unit: '', raw: v, id: thing.id, from: thing }], n = Math.max(...cols.map(c => c.raw.length)), odd = cols.some(c => c.raw.length !== n); for (const c of cols) c.v = c.raw.length === n ? c.raw : resample(c.raw, n);
    load(w, { name: cols.length > 1 ? `${cols.length} ting side om side` : cut(thing.name || 'Ting', 34), things: true, timed: true, n, labels: Array.from({ length: n }, (_, i) => `nr. ${i + 1}`), cols, cat: null, note: odd ? 'Rekkene er strukket til samme lengde.' : null }, null); w.say(cols.length > 1 ? `«${cut(thing.name, 30)}» står nå ved siden av de andre tingene.` : `«${cut(thing.name, 30)}» ble en rekke med ${v.length} tall. Legg en ting til for å sammenligne.`);
  },
});
