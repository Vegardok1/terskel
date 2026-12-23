// Oversetter beskrivelser fra buret til ekte 3D. Rommene ser aldri three.js.
import * as THREE from '../lib/three.module.js';

const V = (a, d = [0, 0, 0]) => (Array.isArray(a) ? a : d);
const lin = c => new THREE.Color(typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : '#999999');
const num = (v, d) => (Number.isFinite(v) ? v : d);

/* ---------- overflater (tegnes i kode, ingen bildefiler) ---------- */
const texCache = new Map();
function noiseCanvas(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); return c; }
function rand(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function speckle(g, s, n, a, r, seed) { const q = rand(seed); for (let i = 0; i < n; i++) { const v = q() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${a * q()})`; const x = q() * s, y = q() * s, w = r * (.4 + q()); g.beginPath(); g.ellipse(x, y, w, w * (.5 + q() * .5), q() * 3, 0, 7); g.fill(); } }
function clouds(g, s, a, seed) { const q = rand(seed); for (let i = 0; i < 60; i++) { const x = q() * s, y = q() * s, r = s * (.08 + q() * .22), v = q() < .5 ? 0 : 255; for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { if (x + dx + r < 0 || x + dx - r > s || y + dy + r < 0 || y + dy - r > s) continue; const k = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); k.addColorStop(0, `rgba(${v},${v},${v},${a})`); k.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = k; g.fillRect(0, 0, s, s); } } }
const PAINT = {
  plaster(g, s) { g.fillStyle = '#efefef'; g.fillRect(0, 0, s, s); clouds(g, s, .007, 3); speckle(g, s, 1400, .035, 1.6, 4); },
  plain(g, s) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); },
  wood(g, s) { const q = rand(9), n = 6; for (let i = 0; i < n; i++) { const y = i * s / n, v = 205 + q() * 45; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, s, s / n); for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(0,0,0,${.03 + q() * .07})`; g.lineWidth = .6 + q() * 1.4; const yy = y + q() * s / n, a = q() * 5, f = 1 + Math.floor(q() * 2), p = q() * 6; g.beginPath(); for (let x = 0; x <= s; x += 16) g.lineTo(x, Math.min(y + s / n, Math.max(y, yy + Math.sin(x / s * 6.2832 * f + p) * a))); g.stroke(); } g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(0, y, s, 1.6); const x = q() * s; g.fillRect(x, y, 1.6, s / n); } },
  stone(g, s) { const q = rand(5); g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, s, s); clouds(g, s, .03, 8); speckle(g, s, 2600, .14, 1.6, 6); const n = 4; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = q() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${q() * .07})`; g.fillRect(i * s / n, j * s / n, s / n, s / n); } g.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < n; i++) { g.fillRect(i * s / n, 0, 2, s); g.fillRect(0, i * s / n, s, 2); } },
  tile(g, s) { const q = rand(15), n = 8; g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, s, s); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 226 + q() * 29; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * s / n + 2, j * s / n + 2, s / n - 4, s / n - 4); } },
  brick(g, s) { const q = rand(25), n = 12; g.fillStyle = '#a9a9a9'; g.fillRect(0, 0, s, s); for (let j = 0; j < n; j++) for (let i = -1; i < 5; i++) { const v = 190 + q() * 62; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect((i + (j % 2) * .5) * s / 4 + 2, j * s / n + 2, s / 4 - 4, s / n - 4); } speckle(g, s, 1500, .12, 2, 7); },
  sand(g, s) { g.fillStyle = '#ececec'; g.fillRect(0, 0, s, s); clouds(g, s, .03, 13); speckle(g, s, 7000, .16, 1.1, 14); },
  grass(g, s) { const q = rand(33); g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, s, s); clouds(g, s, .05, 31); for (let i = 0; i < 9000; i++) { const v = q() < .55 ? 0 : 255, x = q() * s, y = q() * s; g.strokeStyle = `rgba(${v},${v},${v},${q() * .2})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (q() - .5) * 6, y - 3 - q() * 7); g.stroke(); } },
  carpet(g, s) { const q = rand(43); g.fillStyle = '#dedede'; g.fillRect(0, 0, s, s); for (let i = 0; i < 16000; i++) { const v = q() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${q() * .13})`; g.fillRect(q() * s, q() * s, 2, 2); } },
  metal(g, s) { const q = rand(53); g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, s, s); for (let i = 0; i < 700; i++) { const v = q() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${q() * .07})`; g.fillRect(0, q() * s, s, 1 + q()); } },
  water(g, s) { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, s, s); clouds(g, s, .04, 63); },
};
const TILE = { plaster: 3, wood: 1.8, stone: 3.2, tile: 1.6, brick: 1.5, sand: 3, grass: 2.4, carpet: 1.6, metal: 2, water: 6, plain: 1 };
function surfaceTex(kind) { if (!PAINT[kind]) kind = 'plain'; if (!texCache.has(kind)) { const t = new THREE.CanvasTexture(noiseCanvas(kind === 'plain' ? 4 : 512, PAINT[kind])); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(kind, t); } return texCache.get(kind); }
/** Flate med riktig gjentakelse: UV i meter. */
function surface(w, h, kind, color, uv0 = [0, 0]) {
  const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv, k = TILE[kind] || 1; for (let i = 0; i < a.count; i++) a.setXY(i, (a.getX(i) * w + uv0[0]) / k, (a.getY(i) * h + uv0[1]) / k);
  const shiny = kind === 'metal' || kind === 'water' || kind === 'tile'; const m = shiny ? new THREE.MeshStandardMaterial({ map: surfaceTex(kind), color: lin(color), roughness: kind === 'water' ? .12 : .42, metalness: kind === 'metal' ? .7 : 0, envMapIntensity: .7 }) : new THREE.MeshLambertMaterial({ map: surfaceTex(kind), color: lin(color) });
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o;
}

/* ---------- materialer ---------- */
function material(p, extra = {}) {
  const c = lin(p.color || '#cccccc'), rough = num(p.rough, .8), metal = num(p.metal, 0), glow = Math.max(0, num(p.glow, 0));
  const o = { color: c, side: p.double ? THREE.DoubleSide : THREE.FrontSide, wireframe: !!p.wire, ...extra }; if (p.opacity !== undefined && p.opacity < 1) { o.transparent = true; o.opacity = num(p.opacity, 1); o.depthWrite = p.opacity > .6; }
  if (p.flat) o.flatShading = true; if (glow) { o.emissive = lin(p.glowColor || p.color || '#ffffff'); o.emissiveIntensity = glow; }
  return metal > .05 || rough < .55 ? new THREE.MeshStandardMaterial({ ...o, roughness: rough, metalness: metal, envMapIntensity: 1 }) : new THREE.MeshLambertMaterial(o);
}
function restyle(m, p) {
  if (p.color) { m.color.copy(lin(p.color)); if (m.emissive && !p.glowColor && m.emissiveIntensity) m.emissive.copy(m.color); } if (p.glowColor && m.emissive) m.emissive.copy(lin(p.glowColor));
  if (p.glow !== undefined && m.emissive) { if (m.emissive.r + m.emissive.g + m.emissive.b === 0) m.emissive.copy(m.color); m.emissiveIntensity = Math.max(0, num(p.glow, 0)); }
  if (p.opacity !== undefined) { const t = p.opacity < 1; if (m.transparent !== t && !m.isPointsMaterial) { m.transparent = t; m.needsUpdate = true; } m.opacity = num(p.opacity, 1); m.depthWrite = p.opacity > .6; } if (p.rough !== undefined && m.roughness !== undefined) m.roughness = num(p.rough, .8); if (p.metal !== undefined && m.metalness !== undefined) m.metalness = num(p.metal, 0); if (p.wire !== undefined) m.wireframe = !!p.wire;
}

/* ---------- geometri ---------- */
const S = (v, d, mx) => Math.max(3, Math.min(mx, num(v, d) | 0));
const geoCache = new Map();
const shared = (key, f) => { if (!geoCache.has(key)) { const g = f(); g.userData.shared = true; geoCache.set(key, g); } return geoCache.get(key); };
const GEO = {
  box: p => { const [x, y, z] = V(p.size, [1, 1, 1]); return shared(`b${x},${y},${z}`, () => new THREE.BoxGeometry(x, y, z)); },
  sphere: p => shared(`s${p.r},${p.seg}`, () => new THREE.SphereGeometry(num(p.r, .5), S(p.seg, 28, 96), S((p.seg || 28) * .6, 18, 64))),
  cyl: p => new THREE.CylinderGeometry(num(p.r1, num(p.r, .5)), num(p.r2, num(p.r, .5)), num(p.h, 1), S(p.seg, 28, 128), 1, !!p.open),
  cone: p => new THREE.ConeGeometry(num(p.r, .5), num(p.h, 1), S(p.seg, 28, 96)),
  torus: p => new THREE.TorusGeometry(num(p.r, .5), num(p.tube, .1), 14, S(p.seg, 56, 160)),
  capsule: p => new THREE.CapsuleGeometry(num(p.r, .3), num(p.h, 1), 6, 18),
  plane: p => { const [x, y] = V(p.size, [1, 1]); return new THREE.PlaneGeometry(x, y); },
  disc: p => new THREE.CircleGeometry(num(p.r, .5), S(p.seg, 40, 128)),
  lathe: p => new THREE.LatheGeometry(p.points.map(a => new THREE.Vector2(Math.max(0, a[0]), a[1])), S(p.seg, 36, 128)),
  tube: p => { const c = new THREE.CatmullRomCurve3(p.points.map(a => new THREE.Vector3(...a)), !!p.closed); return new THREE.TubeGeometry(c, Math.min(600, Math.max(8, p.points.length * 5)), num(p.r, .05), S(p.seg, 8, 24), !!p.closed); },
  mesh: p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.positions, 3)); if (p.colors) g.setAttribute('color', new THREE.BufferAttribute(p.colors, 3)); if (p.indices) g.setIndex(new THREE.BufferAttribute(p.indices, 1)); g.computeVertexNormals(); return g; },
};
const UNIT = {
  box: () => new THREE.BoxGeometry(1, 1, 1), sphere: () => new THREE.SphereGeometry(.5, 14, 10), cyl: () => new THREE.CylinderGeometry(.5, .5, 1, 14), cone: () => new THREE.ConeGeometry(.5, 1, 12), disc: () => new THREE.CircleGeometry(.5, 20),
  blade: () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, -.36, .05, .05, .36, .05, .05, 0, .5, .16], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); g.computeVertexNormals(); return g; },
};

/* ---------- tekst ---------- */
const FONT = { sans: '"Familjen Grotesk", system-ui, sans-serif', serif: '"Literata", Georgia, serif', mono: '"JetBrains Mono", ui-monospace, monospace', hand: '"Caveat", "Segoe Print", cursive' };
function textMesh(p) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: p.double ? THREE.DoubleSide : THREE.FrontSide, toneMapped: false })); o.userData.text = { ...p }; drawText(o); return o;
}
function drawText(o) {
  const p = o.userData.text, size = num(p.size, .2), px = Math.round(Math.max(28, Math.min(96, 40 + size * 90))), c = document.createElement('canvas'), g = c.getContext('2d'), fam = FONT[p.font] || FONT.sans, wt = p.weight || (p.font === 'hand' ? 600 : 550); const f = `${wt} ${px}px ${fam}`; g.font = f;
  const maxPx = p.max ? p.max / size * px * .72 : Infinity, lines = []; for (const para of String(p.text ?? '').slice(0, 1200).split('\n')) { let l = ''; for (const w of para.split(' ')) { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > maxPx && l) { lines.push(l); l = w; } else l = t; } lines.push(l); }
  const lh = px * 1.24, W = Math.max(4, Math.min(2048, Math.ceil(Math.max(...lines.map(l => g.measureText(l).width)) + px * .3))), Hh = Math.max(4, Math.min(2048, Math.ceil(lines.length * lh + px * .2))); c.width = W; c.height = Hh; g.font = f; g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff'; const al = p.align || 'center'; g.textAlign = al; const x = al === 'left' ? px * .15 : al === 'right' ? W - px * .15 : W / 2; lines.forEach((l, i) => g.fillText(l, x, px * .1 + lh * i + px * .92));
  o.material.map?.dispose(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; o.material.map = t; o.material.color.copy(lin(p.color || '#222222')); if (p.glow) o.material.color.multiplyScalar(1 + p.glow * .5); o.material.opacity = num(p.opacity, 1); o.material.needsUpdate = true;
  const k = size / (px * .72); o.geometry.dispose(); o.geometry = new THREE.PlaneGeometry(W * k, Hh * k); if (al === 'left') o.geometry.translate(W * k / 2, 0, 0); if (al === 'right') o.geometry.translate(-W * k / 2, 0, 0);
}
function imageTex(im) { const n = im.w * im.h, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = im.d[i * 3]; d[i * 4 + 1] = im.d[i * 3 + 1]; d[i * 4 + 2] = im.d[i * 3 + 2]; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, im.w, im.h); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.magFilter = im.w < 24 ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
let dot; const dotTex = () => { if (!dot) { const c = noiseCanvas(64, g => { const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(.35, 'rgba(255,255,255,.55)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }); dot = new THREE.CanvasTexture(c); } return dot; };

/* ---------- knapper og skyvere ---------- */
function button(p) { const g = new THREE.Group(), c = p.color || '#1f49c9'; const base = new THREE.Mesh(shared('bt1', () => new THREE.CylinderGeometry(.13, .15, .05, 28)), material({ color: '#f3ece0', rough: .5 })), cap = new THREE.Mesh(shared('bt2', () => new THREE.CylinderGeometry(.095, .1, .06, 28)), material({ color: c, rough: .4, glow: .12 })); base.rotation.x = cap.rotation.x = Math.PI / 2; cap.position.z = .045; const plate = labelPlate(p.label || '', .1); plate.position.y = -.27; g.add(base, cap, plate); g.userData.cap = cap; g.userData.plate = plate; const hit = new THREE.Mesh(shared('bth', () => new THREE.BoxGeometry(.7, .62, .16)), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, -.12, .03); g.add(hit); return g; }
function labelPlate(text, size) { const t = textMesh({ text, size, color: '#2a2622', max: 2.4 }); t.geometry.computeBoundingBox(); const b = t.geometry.boundingBox, w = b.max.x - b.min.x + .1, h = b.max.y - b.min.y + .05, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ color: lin('#fbf6ec') })); const g = new THREE.Group(); t.position.z = .012; g.add(m, t); g.userData.t = t; g.userData.m = m; return g; }
function slider(p) { const g = new THREE.Group(), W = num(p.width, 1.2), a = num(p.min, 0), b = num(p.max, 1); const rail = new THREE.Mesh(new THREE.BoxGeometry(W + .1, .05, .04), material({ color: '#f3ece0', rough: .5 })), fill = new THREE.Mesh(new THREE.BoxGeometry(1, .054, .044), material({ color: p.color || '#1f49c9' })), knob = new THREE.Mesh(shared('sk', () => new THREE.SphereGeometry(.085, 24, 16)), material({ color: p.color || '#1f49c9', rough: .4 })), plate = labelPlate(p.label || '', .09), hit = new THREE.Mesh(new THREE.BoxGeometry(W + .4, .4, .2), new THREE.MeshBasicMaterial({ visible: false })); plate.position.y = -.22; g.add(rail, fill, knob, plate, hit); g.userData.slider = { a, b, W, step: num(p.step, 0), value: num(p.value, a), knob, fill, label: p.label || '', plate }; slide(g, g.userData.slider.value); return g; }
function slide(g, v) { const s = g.userData.slider; v = Math.min(s.b, Math.max(s.a, v)); if (s.step) v = Math.round((v - s.a) / s.step) * s.step + s.a; s.value = v; const k = s.b > s.a ? (v - s.a) / (s.b - s.a) : 0; s.knob.position.set((k - .5) * s.W, 0, .05); s.fill.scale.x = Math.max(.001, k * s.W); s.fill.position.x = -s.W / 2 + k * s.W / 2; return v; }

/* ---------- lag, endre, fjern ---------- */
function make(kind, p) {
  let o; const solid = m => { m.castShadow = p.cast !== false && !(p.opacity < .5); m.receiveShadow = true; return m; };
  if (kind === 'mesh' && p.unlit) { o = new THREE.Mesh(GEO.mesh(p), new THREE.MeshBasicMaterial({ color: p.color ? lin(p.color) : new THREE.Color(1, 1, 1), vertexColors: !!p.colors, side: p.double ? THREE.DoubleSide : THREE.FrontSide, transparent: p.opacity < 1, opacity: num(p.opacity, 1) })); o.frustumCulled = false; }
  else if (GEO[kind]) { if (kind === 'mesh' && p.positions.length > 900000) throw new Error('mesh: for mange punkter'); o = solid(new THREE.Mesh(GEO[kind](p), material(p, kind === 'mesh' && p.colors ? { vertexColors: true, ...(p.color ? {} : { color: new THREE.Color(1, 1, 1) }) } : {}))); if (kind === 'mesh') o.frustumCulled = false; }
  else if (kind === 'line') { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.points, 3)); o = new THREE.Line(g, new THREE.LineBasicMaterial({ color: lin(p.color || '#333333'), transparent: p.opacity < 1, opacity: num(p.opacity, 1) })); if (p.glow) o.material.color.multiplyScalar(1 + p.glow); o.frustumCulled = false; }
  else if (kind === 'points') { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); o = new THREE.Points(g, new THREE.PointsMaterial({ size: num(p.size, .05), vertexColors: true, color: lin(p.color || '#ffffff'), transparent: true, opacity: num(p.opacity, 1), depthWrite: false, map: p.soft === false ? null : dotTex(), blending: p.add ? THREE.AdditiveBlending : THREE.NormalBlending })); o.frustumCulled = false; }
  else if (kind === 'instances') { const sh = UNIT[p.shape] ? p.shape : 'box'; o = solid(new THREE.InstancedMesh(shared('u' + sh, UNIT[sh]), material({ ...p, color: '#ffffff', glowColor: p.glowColor || p.color, double: p.double || sh === 'blade' || sh === 'disc' }), p.count)); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(p.count * 3).fill(1), 3); o.frustumCulled = false; }
  else if (kind === 'text') o = textMesh(p);
  else if (kind === 'picture') { const [w, h] = V(p.size, [1, 1]); o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), p.glow ? new THREE.MeshBasicMaterial({ map: imageTex(p.image), side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: imageTex(p.image), side: THREE.DoubleSide })); }
  else if (kind === 'light') { o = new THREE.PointLight(lin(p.color || '#ffffff'), num(p.intensity, 6), num(p.range, 9), 1.8); }
  else if (kind === 'button') o = button(p); else if (kind === 'slider') o = slider(p); else o = new THREE.Group();
  o.userData.kind = kind; apply(o, p, true); return o;
}
function apply(o, p, first) {
  if (p.pos) o.position.set(num(p.pos[0], 0), num(p.pos[1], 0), num(p.pos[2], 0)); if (p.rot) o.rotation.set(num(p.rot[0], 0), num(p.rot[1], 0), num(p.rot[2], 0)); if (p.scale !== undefined) Array.isArray(p.scale) ? o.scale.set(num(p.scale[0], 1), num(p.scale[1], 1), num(p.scale[2], 1)) : o.scale.setScalar(num(p.scale, 1)); if (p.visible !== undefined) o.visible = !!p.visible; if (first) return;
  const k = o.userData.kind;
  if (k === 'text') { const q = o.userData.text; let re = false; for (const f of ['text', 'size', 'max', 'font', 'weight', 'align']) if (p[f] !== undefined && p[f] !== q[f]) { q[f] = p[f]; re = true; } for (const f of ['color', 'opacity', 'glow']) if (p[f] !== undefined) q[f] = p[f]; if (re) drawText(o); else { if (p.color) o.material.color.copy(lin(p.color)); if (p.opacity !== undefined) o.material.opacity = p.opacity; } return; }
  if (k === 'light') { if (p.color) o.color.copy(lin(p.color)); if (p.intensity !== undefined) o.intensity = num(p.intensity, 1); if (p.range !== undefined) o.distance = num(p.range, 9); return; }
  if (k === 'button') { if (p.label !== undefined) { const t = o.userData.plate; o.remove(t); drop(t); const n = labelPlate(p.label, .1); n.position.y = -.27; o.add(n); o.userData.plate = n; } if (p.color || p.glow !== undefined) restyle(o.userData.cap.material, p); return; }
  if (k === 'slider') { if (p.value !== undefined) slide(o, num(p.value, 0)); if (p.label !== undefined) { const s = o.userData.slider; o.remove(s.plate); drop(s.plate); s.plate = labelPlate(p.label, .09); s.plate.position.y = -.22; o.add(s.plate); } return; }
  if (k === 'picture' && p.image) { o.material.map?.dispose(); o.material.map = imageTex(p.image); o.material.needsUpdate = true; }
  if (GEO[k] && k !== 'mesh' && ['size', 'r', 'r1', 'r2', 'h', 'tube', 'points'].some(f => p[f] !== undefined)) { const q = o.userData.geo = { ...(o.userData.geo || {}), ...p }; try { const g = GEO[k](q); if (!o.geometry.userData.shared) o.geometry.dispose(); o.geometry = g; } catch { /* mangler felt */ } }
  if (o.material) restyle(o.material, p);
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), C = new THREE.Vector3();
function buffer(o, name, a) {
  const k = o.userData.kind;
  if (k === 'instances') { const n = Math.min(o.count, a.length / 12 | 0), col = o.instanceColor.array; for (let i = 0; i < n; i++) { const j = i * 12; P.set(a[j], a[j + 1], a[j + 2]); C.set(a[j + 3], a[j + 4], a[j + 5]); if (a[j + 6] || a[j + 7] || a[j + 8]) { E.set(a[j + 6], a[j + 7], a[j + 8]); Q.setFromEuler(E); } else Q.identity(); M.compose(P, Q, C); M.toArray(o.instanceMatrix.array, i * 16); col[i * 3] = srgb(a[j + 9]); col[i * 3 + 1] = srgb(a[j + 10]); col[i * 3 + 2] = srgb(a[j + 11]); } o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; return; }
  if (k === 'points') { const t = o.geometry.attributes[name === 'colors' ? 'color' : 'position']; if (t && t.array.length === a.length) { t.array.set(a); t.needsUpdate = true; } return; }
  const g = o.geometry; if (!g) return; const key = name === 'colors' ? 'color' : 'position'; let t = g.attributes[key]; if (!t || t.array.length !== a.length) { g.setAttribute(key, new THREE.BufferAttribute(a, 3)); if (key === 'position' && k === 'line') g.setDrawRange(0, a.length / 3); } else { t.array.set(a); t.needsUpdate = true; } if (key === 'position') { g.boundingSphere = null; g.boundingBox = null; if (k === 'mesh') g.computeVertexNormals(); }
}
const srgb = c => (c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4));
function drop(o) { o.traverse(x => { if (x.geometry && !x.geometry.userData.shared) x.geometry.dispose(); const m = x.material; if (m) for (const y of Array.isArray(m) ? m : [m]) { if (y.map && ![...texCache.values(), dot].includes(y.map)) y.map.dispose(); y.dispose(); } if (x.isInstancedMesh) x.dispose(); }); }

/* ---------- himmel ---------- */
function sky(top, bottom, stars) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { a: { value: lin(top) }, b: { value: lin(bottom) }, sun: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: new THREE.Color(1, 1, 1) }, sk: { value: 0 } }, vertexShader: 'varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}', fragmentShader: 'uniform vec3 a,b,sun,sc;uniform float sk;varying vec3 v;void main(){vec3 d=normalize(v);float h=smoothstep(-.06,.62,d.y);vec3 c=mix(b,a,pow(h,.8));float s=max(dot(d,sun),0.);c+=sc*sk*(pow(s,900.)*3.+pow(s,24.)*.22+pow(s,4.)*.08);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Mesh(shared('sky', () => new THREE.SphereGeometry(40, 32, 20)), m); o.renderOrder = -1000; o.frustumCulled = false; const g = new THREE.Group(); g.add(o); g.userData.m = m;
  if (stars) { const n = Math.min(4000, stars | 0), p = new Float32Array(n * 3), c = new Float32Array(n * 3), q = rand(77); for (let i = 0; i < n; i++) { const z = q() * 1.1 - .1, t = q() * 6.2832, r = Math.sqrt(Math.max(0, 1 - z * z)); p.set([r * Math.cos(t) * 60, z * 60, r * Math.sin(t) * 60], i * 3); const b = .25 + .75 * q() ** 4, w = q(); c.set([b, b * (.86 + .14 * w), b * (.72 + .28 * (1 - w))], i * 3); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('color', new THREE.BufferAttribute(c, 3)); const s = new THREE.Points(G, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, depthWrite: false, depthTest: false, transparent: true, fog: false, toneMapped: false })); s.renderOrder = -999; s.frustumCulled = false; g.add(s); }
  return g;
}
export { THREE, make, apply, buffer, drop, surface, sky, material, textMesh, drawText, labelPlate, slide, imageTex, lin, dotTex, shared };
