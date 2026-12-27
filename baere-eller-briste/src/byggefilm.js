// Hvordan ble det til? Angrehistorien spilles av som en film, ett steg om gangen, og til slutt slippes det hele.
const vent = ms => new Promise(r => setTimeout(r, ms));
export const kanFilme = app => app.side === 'benk' && !app.regnO && !app.heng && !app.duell && !app.slanking && !app.avler && app.S.fortid.filter(e => !e.bygg).length >= 3;

// Tar opp det som er på skjermen: bordet, det som er tegnet utenpå, og navnet nede i hjørnet
// Med o.utsnitt blir filmen kvadratisk og viser bare den delen av bordet, og med o.lyd følger lyden med
export function opptak(app, tittel = '', o = {}) {
  const lyd = !!o.lyd, type = [...(lyd ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'] : ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E028', 'video/mp4', 'video/webm;codecs=vp9']), 'video/webm'].find(t => globalThis.MediaRecorder?.isTypeSupported?.(t)), c = document.createElement('canvas'); if (!type || !c.captureStream) return null;
  const f = Math.min(1, 1600 / Math.max(app.c.width, app.c.height)), W = c.width = o.utsnitt ? 1080 : Math.round(app.c.width * f / 2) * 2, H = c.height = o.utsnitt ? 1080 : Math.round(app.c.height * f / 2) * 2, x = c.getContext('2d'), st = c.captureStream(30); if (lyd) for (const t of o.lyd.getAudioTracks()) st.addTrack(t); const k = o.utsnitt ? 1.5 : W / app.view.w, R = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 9e6 }), D = []; R.ondataavailable = e => e.data.size && D.push(e.data); const ferdig = new Promise(r => { R.onstop = R.onerror = r; }); let gaar = true;
  const bilde = () => {
    if (!gaar) return; const lys = app.lysbord > .2, h = H / k, b = W / k; x.setTransform(1, 0, 0, 1, 0, 0);
    if (o.utsnitt) { const [a, q, br, ho] = o.utsnitt(), e = app.c.width / app.view.w; x.fillStyle = lys ? '#f4f0e6' : '#0d0c0a'; x.fillRect(0, 0, W, H); for (const l of [app.c, app.over]) x.drawImage(l, a * e, q * e, br * e, ho * e, 0, 0, W, H); }
    else { x.drawImage(app.c, 0, 0, W, H); x.drawImage(app.over, 0, 0, W, H); }
    x.setTransform(k, 0, 0, k, 0, 0); if (o.tegn) { x.save(); o.tegn(x, b, h, lys); x.restore(); } x.textBaseline = 'alphabetic'; x.fillStyle = lys ? '#1b1813' : '#f3ecdf'; x.textAlign = 'left'; x.font = '750 20px "Schibsted Grotesk", sans-serif'; if (tittel) x.fillText(tittel, 24, h - 26); x.textAlign = 'right'; x.globalAlpha = .7; x.font = '800 15px "Schibsted Grotesk", sans-serif'; if (b > 420 || !tittel) x.fillText('Bære eller briste', b - 24, o.tegn ? 38 : h - 26); x.globalAlpha = 1; requestAnimationFrame(bilde);
  }; bilde(); R.start();
  return { async stopp() { gaar = false; if (R.state !== 'inactive') R.stop(); await ferdig; return D.length ? { blob: new Blob(D, { type: type.split(';')[0] }), navn: `${o.navn || 'slik-ble-det'}.${type.includes('mp4') ? 'mp4' : 'webm'}` } : null; } };
}

// Stegene, uten dem der ingenting ble endret
export function steg(S) { const L = [], sist = S.bygg || S.w.save(); let for_ = ''; for (const w of [...S.fortid.filter(e => !e.bygg).map(e => e.w), sist]) { const n = JSON.stringify([w.ting, w.ledd]); if (n !== for_) L.push(w); for_ = n; } return L; }

// Rører noe seg fortsatt? Da er ikke filmen ferdig
const urolig = w => w.ting.some(t => { if (!t.dyn || t.loft) return false; const v = t.pb.getLinearVelocity(); return Math.hypot(v.x, v.y) / w.S > .06 * w.bredde || Math.abs(t.pb.getAngularVelocity()) > .8; });

export async function byggefilm(app, lagre = false) {
  if (!kanFilme(app) || app.bf) return; const { S } = app; app.ui.lukk(); if (app.modus !== 'bygger') app.spol({ straks: true }); app.film = null; const L = steg(S), siste = L.at(-1), F = app.bf = { n: L.length, av: false }, tikk = Math.min(420, Math.max(app.ro ? 200 : 90, 6500 / L.length)); app.ui.visKort(null); app.valgt = null; app.velgVerktoy('hand', true); document.body.classList.add('ser');
  const O = lagre ? opptak(app, app.byggnavn || '') : null; let ute = null;
  try {
    for (const w of L) { const t0 = performance.now(); S._bruk({ w }); S.w.forstorr = app.forstorr; app.utgave++; app.lyd.klikk('sett'); app.rordBilde(tikk + 60); await vent(Math.max(30, tikk - (performance.now() - t0))); if (F.av) break; }
    S._bruk({ w: siste }); S.w.forstorr = app.forstorr; app.utgave++; app.rordBilde(600); if (!F.av) { await vent(650); app.slipp(); const w = S.w; for (let i = 0; i < 160 && !F.av && S.w === w; i++) { await vent(100); if (app.modus !== 'gar') break; if (w.tid > (app.kjede?.n > 3 ? app.kjede.sist + 1.4 : 3.2) && !(w.tid < 12 && urolig(w)) || w.tid > 14) break; } }
  } finally { ute = O && await O.stopp(); app.bf = null; document.body.classList.remove('ser'); app.ui.oppdater(); app.rordBilde(300); }
  if (F.av && !lagre) return; let tekst = `${L.length} steg fra tomt bord til ferdig.`; if (lagre) tekst = !O ? 'Nettleseren kan ikke lage film. Ta opp skjermen i stedet.' : ute && await app.lastNed(ute.blob, ute.navn) ? `Lagret ${ute.navn}.` : 'Filmen ble ikke lagret.';
  app.ui.visKort({ slag: 'info gaudi', id: 'byggefilm', tittel: 'Slik ble det til.', tekst, knapper: [['En gang til', () => byggefilm(app)], !lagre && ['Lagre som film', () => byggefilm(app, true)], ['Bygg videre', () => { app.spol({ straks: true }); app.ui.visKort(null); }, 'hoved']].filter(Boolean) });
}
