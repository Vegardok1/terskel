// Lagring: privat hos den som er logget inn (db), ellers i nettleseren.
export const use = name => { try { return window.claude?.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null); } catch { return Promise.resolve(null); } };
const late = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
export class Store {
  constructor() { this.t = new Map(); this.db = (async () => { const [db, user] = await Promise.all([use('db'), use('user')]); if (!db || !user) return null; const id = await user.id().catch(() => null); return id ? { db, base: `data/users/${id}/` } : null; })(); }
  local(k) { try { return JSON.parse(localStorage.getItem('terskel:' + k)); } catch { return null; } }
  async get(k) { const l = this.local(k); try { const d = await late(this.db, 5000); if (d) { const s = await late(d.db.doc(d.base + k).get(), 6000); if (s && s.exists) { const v = s.data(); if (!l || (v.n || 0) > (l.n || 0)) { let t = v.v || ''; for (let i = 1; i < (v.c || 1); i++) { const q = await late(d.db.doc(`${d.base}${k}~${i}`).get(), 6000), x = q?.exists && q.data(); if (!x || x.n !== v.n) throw new Error('ufullstendig'); t += x.v; } return JSON.parse(t); } } } } catch { /* bruker lokal kopi */ } return l ? JSON.parse(l.v) : null; }
  set(k, v) { const rec = { n: Date.now(), v: JSON.stringify(v) }; try { localStorage.setItem('terskel:' + k, JSON.stringify(rec)); } catch { /* full eller sperret */ } clearTimeout(this.t.get(k)); this.t.set(k, setTimeout(async () => { try { const d = await this.db; if (!d) return; const S = 180000, c = Math.max(1, Math.ceil(rec.v.length / S)); if (c > 40) return; for (let i = c - 1; i >= 0; i--) await d.db.doc(d.base + k + (i ? '~' + i : '')).set({ n: rec.n, c, v: rec.v.slice(i * S, (i + 1) * S) }); } catch { /* lokal kopi finnes */ } }, 1200)); }
  /* Felles rom: alle som er logget inn og har tilgang til huset ser dem. */
  async sharedRooms() { const d = await late(this.db, 9000); if (!d) return null; try { const s = await late(d.db.collection('rom').get(), 8000); return s ? s.docs.map(x => ({ ...x.data(), id: x.id })) : null; } catch { return null; } }
  async share(id, rec) { const d = await this.db; if (!d) throw new Error('Du må være logget inn for å dele.'); await d.db.doc('rom/' + id).set(rec); }
  async unshare(id) { const d = await this.db; if (d) await d.db.doc('rom/' + id).delete(); }
  get me() { return this.db.then(d => d?.base.split('/')[2] || null); }
}
