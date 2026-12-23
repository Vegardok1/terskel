// Lagring: privat hos den som er logget inn (db), ellers i nettleseren.
export const use = name => { try { return window.claude?.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null); } catch { return Promise.resolve(null); } };
const late = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
export class Store {
  constructor() { this.t = new Map(); this.db = (async () => { const [db, user] = await Promise.all([use('db'), use('user')]); if (!db || !user) return null; const id = await user.id().catch(() => null); return id ? { db, base: `data/users/${id}/` } : null; })(); }
  local(k) { try { return JSON.parse(localStorage.getItem('terskel:' + k)); } catch { return null; } }
  async get(k) { const l = this.local(k); try { const d = await late(this.db, 5000); if (d) { const s = await late(d.db.doc(d.base + k).get(), 6000); if (s && s.exists) { const v = s.data(); if (!l || (v.n || 0) >= (l.n || 0)) return JSON.parse(v.v); } } } catch { /* bruker lokal kopi */ } return l ? JSON.parse(l.v) : null; }
  set(k, v) { const rec = { n: Date.now(), v: JSON.stringify(v) }; try { localStorage.setItem('terskel:' + k, JSON.stringify(rec)); } catch { /* full eller sperret */ } clearTimeout(this.t.get(k)); this.t.set(k, setTimeout(async () => { try { const d = await this.db; if (d && rec.v.length < 700000) await d.db.doc(d.base + k).set(rec); } catch { /* lokal kopi finnes */ } }, 1200)); }
}
