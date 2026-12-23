// Kjører inne i buret (en Web Worker) sammen med koden til ett rom.
// Rommet kan bare snakke med huset gjennom w. Det har ikke nett, side eller lagring.
import { Thing, clamp, rng } from './things.js';

const KINDS = ['box', 'sphere', 'cyl', 'cone', 'torus', 'plane', 'disc', 'capsule', 'lathe', 'tube', 'mesh', 'line', 'points', 'instances', 'text', 'picture', 'light', 'group', 'button', 'slider'];
const LIMIT = { objects: 4000, things: 32 };

function makeRuntime(post, boot = {}) {
  let def = null, ops = [], xfer = [], next = 1, t = 0, reqs = new Map(), rq = 1, blocks = 1, live = 0; const H = new Map(), dirty = new Set(), bufs = new Set(), events = {};
  const op = (...a) => ops.push(a);
  const flush = extra => { for (const h of dirty) if (h.alive) op('set', h.id, h._p); for (const h of dirty) h._p = {}; dirty.clear(); for (const h of bufs) if (h.alive) for (const k of h._b) { const c = h[k].slice(); xfer.push(c.buffer); op('buf', h.id, k, c); } for (const h of bufs) h._b.clear(); bufs.clear(); const m = { t: 'ops', ops, ...extra }; const x = xfer; ops = []; xfer = []; post(m, x); };
  const fail = (phase, e) => post({ t: 'error', phase, message: String(e && e.message || e), stack: String(e && e.stack || '').split('\n').slice(0, 5).join('\n') });
  const safe = (phase, f) => { try { const r = f(); if (r && r.then) r.catch(e => fail(phase, e)).then(() => flush()); return r; } catch (e) { fail(phase, e); } };

  class Handle {
    constructor(kind, p) { this.id = next++; this.kind = kind; this.alive = true; this._p = {}; this._b = new Set(); this.p = p.pos ? [...p.pos] : [0, 0, 0]; H.set(this.id, this); live++; }
    set(o) { if (!this.alive) return this; const q = { ...o }; if (q.parent) q.parent = q.parent.id; Object.assign(this._p, q); if (q.pos) this.p = [...q.pos]; dirty.add(this); return this; }
    pos(x, y, z) { return this.set({ pos: [x, y, z] }); }
    rot(x, y, z) { return this.set({ rot: [x, y, z] }); }
    scale(x, y, z) { return this.set({ scale: y === undefined ? x : [x, y, z] }); }
    color(c) { return this.set({ color: c }); }
    glow(g) { return this.set({ glow: g }); }
    opacity(o) { return this.set({ opacity: o }); }
    visible(v) { return this.set({ visible: !!v }); }
    text(s) { return this.set({ text: String(s) }); }
    touch(k = 'data') { this._b.add(k); bufs.add(this); return this; }
    at(i, o) { const d = this.data, k = i * 12; if (o.pos) { d[k] = o.pos[0]; d[k + 1] = o.pos[1]; d[k + 2] = o.pos[2]; } if (o.size !== undefined) { const s = o.size; if (typeof s === 'number') d[k + 3] = d[k + 4] = d[k + 5] = s; else { d[k + 3] = s[0]; d[k + 4] = s[1]; d[k + 5] = s[2]; } } if (o.rot) { d[k + 6] = o.rot[0]; d[k + 7] = o.rot[1]; d[k + 8] = o.rot[2]; } if (o.color) { const v = parseInt(o.color.slice(1), 16); d[k + 9] = (v >> 16) / 255; d[k + 10] = ((v >> 8) & 255) / 255; d[k + 11] = (v & 255) / 255; } return this.touch(); }
    onClick(f) { this._click = f; op('hot', this.id, 'click'); return this; }
    onThing(f) { this._thing = f; op('hot', this.id, 'thing'); return this; }
    onChange(f) { this._change = f; return this; }
    remove() { if (!this.alive) return; this.alive = false; live--; H.delete(this.id); op('del', this.id); }
  }
  const add = (kind, p = {}) => {
    if (live >= LIMIT.objects) throw new Error(`Rommet har for mange objekter (maks ${LIMIT.objects}). Bruk w.instances.`);
    const h = new Handle(kind, p), q = { ...p }; if (q.parent) q.parent = q.parent.id; if (q.onClick) { h._click = q.onClick; q.hot = 'click'; delete q.onClick; } if (q.onChange) { h._change = q.onChange; delete q.onChange; } if (q.onThing) { h._thing = q.onThing; q.hotThing = true; delete q.onThing; }
    if (kind === 'instances') { const n = q.count | 0; if (n < 1 || n > 20000) throw new Error('instances: count må være 1–20000'); h.data = new Float32Array(n * 12); const c = parseInt((q.color || '#ffffff').slice(1), 16); for (let i = 0; i < n; i++) { const k = i * 12; h.data[k + 9] = (c >> 16) / 255; h.data[k + 10] = ((c >> 8) & 255) / 255; h.data[k + 11] = (c & 255) / 255; } h.touch(); }
    if (kind === 'points') { const n = q.count | 0; if (n < 1 || n > 60000) throw new Error('points: count må være 1–60000'); h.data = new Float32Array(n * 3); h.colors = new Float32Array(n * 3).fill(1); h.touch(); }
    if (kind === 'mesh') { h.positions = Float32Array.from(q.positions); if (q.colors) { h.colors = Float32Array.from(q.colors); q.colors = h.colors.slice(); } q.positions = h.positions.slice(); if (q.indices) q.indices = Uint32Array.from(q.indices); }
    if (kind === 'line') { h.points = Float32Array.from(Array.isArray(q.points[0]) ? q.points.flat() : q.points); q.points = h.points.slice(); }
    op('add', h.id, kind, q); return h;
  };
  const svc = (name, args) => new Promise((ok, no) => { const id = rq++; reqs.set(id, { ok, no }); op('svc', id, name, args); if (!busy) flush(); });
  let busy = false;

  const w = {
    get t() { return t; }, player: { x: 0, y: 0, z: 0, yaw: 0, inside: false }, saved: boot.saved ?? null, held: null, size: [0, 0, 0],
    random: rng(boot.seed ?? 1),
    env: o => op('env', o), block: o => { const id = blocks++; op('block', id, o); return { remove: () => op('unblock', id) }; }, ground: o => op('ground', { ...o, heights: Float32Array.from(o.heights) }),
    say: (s, o = {}) => op('say', String(s).slice(0, 400), o), play: (notes, o = {}) => op('play', notes, o), save: o => { w.saved = o; op('save', JSON.parse(JSON.stringify(o))); },
    thing: ({ name, facets, pos, from, id }) => { const g = new Thing({ id, name, facets, trail: from ? [...from.trail] : [] }); op('thing', g.toJSON(), pos || [0, 1.2, 0]); return g; }, unthing: g => op('unthing', g.id || g),
    on: (e, f) => { events[e] = f; op('listen', e); }, go: id => op('go', id), move: (x, z, yaw) => op('move', x, z, yaw), walk: (x, z) => op('walk', x, z), clear: () => { for (const h of [...H.values()]) h.remove(); },
    ask: (prompt, o = {}) => svc('ask', { prompt, ...o }), call: (server, tool, args = {}) => svc('call', { server, tool, args }), can: name => svc('can', { name }),
    input: o => svc('input', o), choose: o => svc('choose', o), file: o => svc('file', o || {}), download: o => svc('download', o),
  };
  for (const k of KINDS) w[k] = p => add(k, p);

  return {
    room(d) { if (def) throw new Error('Et rom kan bare kalle room() én gang'); if (!d || typeof d !== 'object') throw new Error('room() trenger et objekt'); def = d; },
    meta() { if (!def) return null; const { id, name, about, size, accent, needs, door, fly } = def; return { id, name, about, size, accent, needs: needs || [], door: door || null, fly: !!fly }; },
    get w() { return w; }, count: () => live,
    msg(m) {
      busy = true;
      try {
        if (m.t === 'start') { if (!def) { fail('start', 'Koden kaller aldri room({...})'); } else { w.size = def.size || [10, 4, 10]; safe('setup', () => def.setup && def.setup(w)); } busy = false; flush({ ready: true }); return; }
        if (m.t === 'tick') { const dt = clamp(m.time - t, 0, .1); t = m.time; Object.assign(w.player, m.player); w.held = m.held || null; const a = performance.now(); safe('update', () => def && def.update && def.update(w, t, dt)); busy = false; flush({ done: true, ms: performance.now() - a }); return; }
        if (m.t === 'ping') { busy = false; flush({ pong: true }); return; }
        if (m.t === 'click') { const h = H.get(m.id); if (h && h._click) safe('click', () => h._click(m.at, h)); }
        if (m.t === 'slider') { const h = H.get(m.id); if (h && h._change) safe('change', () => h._change(m.value, h)); }
        if (m.t === 'thing') { const g = Thing.from(m.thing), h = H.get(m.id); g.trail = [...g.trail, def.name]; safe('receive', () => h && h._thing ? h._thing(g, m.at, h) : def.receive ? def.receive(w, g, m.at) : w.say('Dette rommet tar ikke imot ting ennå.')); }
        if (m.t === 'event' && events[m.name]) safe(m.name, () => events[m.name](m.data));
        if (m.t === 'svc') { const r = reqs.get(m.id); if (r) { reqs.delete(m.id); m.error ? r.no(Object.assign(new Error(m.error), { code: m.code })) : r.ok(m.value); } }
      } finally { busy = false; } flush();
    },
  };
}
export { makeRuntime, KINDS, LIMIT };
