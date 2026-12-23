// Dørene ut av huset: Claude, koblinger, filer og nedlasting. Rom ber om dem, huset bestemmer.
import { use } from './store.js';
import { Thing } from './things.js';
const err = (m, code) => Object.assign(new Error(m), { code });
const TEXT = { not_granted: 'Du sa nei til dette.', sampling_disabled: 'Claude er ikke tilgjengelig her.', rate_limited: 'For mange spørsmål på en gang. Vent litt.', refused: 'Claude ville ikke svare på dette.', server_not_connected: 'Tjenesten er ikke koblet til.', needs_reauth: 'Du må logge inn på tjenesten på nytt.', cancelled: 'Avbrutt.' };
const nice = e => err(TEXT[e?.code] || e?.message || 'Noe gikk galt.', e?.code || 'error');
export class Services {
  constructor(house) { this.house = house; this.sample = use('sample'); this.mcp = use('mcp'); this.down = use('downloads'); this.ok = new Set(); }
  async handle(room, name, a = {}) {
    const ui = this.house.ui, trusted = room.entry.builtin, needs = room.meta.needs || [];
    if (name === 'can') return a.name === 'ask' ? !!(await this.sample) : a.name === 'download' ? !!(await this.down) : trusted && !!(await this.mcp);
    if (name === 'input') return ui.input(a); if (name === 'choose') return ui.choose(a); if (name === 'file') return this.file(a);
    if (name === 'download') return this.download(a.filename, a.data);
    if (name === 'ask') { if (!trusted && !this.ok.has(room.id)) { if (!await ui.confirm(`Rommet «${room.meta.name}» vil spørre Claude. Det bruker av din egen Claude-kvote.`, 'Tillat')) throw err('Du sa nei til dette.', 'not_granted'); this.ok.add(room.id); } const s = await this.sample; if (!s) throw err('Claude er ikke tilgjengelig her.', 'unavailable'); const o = { modelTier: a.tier === 'quick' || a.tier === 'complex' ? a.tier : 'default', cache: false }; try { return a.json ? await s.json(String(a.prompt), o) : (await s(String(a.prompt), o)).text; } catch (e) { throw nice(e); } }
    if (name === 'call') { if (!trusted || !needs.includes(a.server)) throw err('Bare innebygde rom kan bruke koblingene dine.', 'not_allowed'); const m = await this.mcp; if (!m) throw err('Koblingen er ikke tilgjengelig her.', 'unavailable'); try { const r = await m.callTool(a.server, a.tool, a.args || {}); if (r.payload !== undefined && r.payload !== null) return r.payload; const t = (r.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n'); try { return JSON.parse(t); } catch { return t; } } catch (e) { throw nice(e); } }
    throw err('Ukjent tjeneste: ' + name);
  }
  file({ accept } = {}) { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.style.display = 'none'; document.body.append(i); i.addEventListener('cancel', () => { i.remove(); ok(null); }); i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return ok(null); if (f.size > 12e6) { this.house.ui.toast('Filen er for stor (maks 12 MB).'); return ok(null); } ok(/^image\//.test(f.type) ? { name: f.name, image: await toImage(f), text: '' } : { name: f.name, text: await f.text() }); }; this.house.ui.pick(() => i.click(), () => { i.remove(); ok(null); }); }); }
  async download(filename, data) { const d = await this.down, name = String(filename || 'terskel.txt').replace(/[^\p{L}\p{N} ._-]/gu, ''), blob = data instanceof Blob ? data : new Blob([data]); if (d) { try { await d.save({ filename: name, data: blob }); return true; } catch { return false; } } try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return true; } catch { return false; } }
}
export async function toImage(file, n = 128) { const b = await createImageBitmap(file), k = Math.min(1, n / Math.max(b.width, b.height)), w = Math.max(2, Math.round(b.width * k)), h = Math.max(2, Math.round(b.height * k)), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(b, 0, 0, w, h); const s = g.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 3); for (let i = 0; i < w * h; i++) d.set([s[i * 4], s[i * 4 + 1], s[i * 4 + 2]], i * 3); return { w, h, d }; }
export { Thing };
