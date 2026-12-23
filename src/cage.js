// Setter sammen kildekoden til buret: ting + sdk + rommets kode i én Worker.
// Buret låses før rommets kode kjører: ingen nett, ingen lagring, ingen ny kode fra tekst.
export const plain = s => s.replace(/^import .*$/gm, '').replace(/^export \{[^}]*\};?\s*$/gm, '');
const IMPORT = /\bimport\b(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*\n)*[(.]/;
/** Det eneste låsen under ikke kan stoppe, er import(). Derfor slipper kode med det aldri inn. */
export const forbidden = code => (IMPORT.test(code) ? 'Et rom kan ikke bruke import.' : '');
const LOCK = `(() => {
const gone = (o, k) => { for (; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) if (o === self || Object.prototype.hasOwnProperty.call(o, k)) try { Object.defineProperty(o, k, { value: undefined, configurable: false, writable: false }); } catch {} };
for (const k of ['fetch','XMLHttpRequest','WebSocket','WebSocketStream','EventSource','WebTransport','RTCPeerConnection','importScripts','indexedDB','caches','cookieStore','Worker','SharedWorker','BroadcastChannel','MessageChannel','Notification','navigator','location','postMessage','close','eval','Function','onmessage','addEventListener','reportError','FontFace','fonts','trustedTypes','webkitRequestFileSystem','webkitRequestFileSystemSync','webkitResolveLocalFileSystemURL']) if (k !== 'onmessage') gone(self, k);
for (const f of [function () {}, async function () {}, function* () {}, async function* () {}]) try { Object.defineProperty(Object.getPrototypeOf(f), 'constructor', { value: undefined, configurable: false, writable: false }); } catch {}
for (const k of ['setTimeout', 'setInterval']) { const f = self[k]; if (f) Object.defineProperty(self, k, { value: (g, ms, ...a) => { if (typeof g !== 'function') throw new TypeError(k + ' trenger en funksjon'); return f(g, ms, ...a); }, configurable: false, writable: false }); }
})();`;
export function cageSource(things, sdk, code, boot) {
  const no = forbidden(code); if (no) code = `throw new Error(${JSON.stringify(no)});`;
  return `'use strict';\n${plain(things)}\n${plain(sdk)}
const __post = self.postMessage.bind(self), __rt = makeRuntime((m, x) => __post(m, x || []), ${JSON.stringify(boot || {})});
self.onmessage = e => __rt.msg(e.data);
${LOCK}
const room = d => __rt.room(d);
try { (function () { 'use strict';\n//@@ROM\n${code}\n//@@SLUTT\n })(); __post({ t: 'meta', meta: __rt.meta() }); } catch (e) { __post({ t: 'error', phase: 'load', message: String(e && e.message || e), stack: String(e && e.stack || '') }); }`;
}
