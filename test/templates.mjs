// Kjører alle malene gjennom samme prøve som rommene:  node test/templates.mjs
// Med --plan tegnes de små grunnplanene på nytt (nederst i src/templates.js). Gjør det når en mal er endret.
import fs from 'fs'; import * as things from '../src/things.js'; import { makeRuntime } from '../src/sdk.js'; import { createPlanner } from '../src/workshop.js'; import { TEMPLATES } from '../src/templates.js'; import { tryRoom } from './room.mjs';
let bad = 0; const ids = new Set();
for (const m of TEMPLATES) {
  const o = await tryRoom(m.code, { seconds: 4 });
  if (!o.meta || o.meta.id !== m.id) o.errors.push('id i koden er ikke lik id i malen'); if (ids.has(m.id)) o.errors.push('id brukt to ganger'); ids.add(m.id);
  bad += o.errors.length; console.log(`${o.errors.length ? 'FEIL' : 'OK  '} ${m.id.padEnd(14)} ${m.code.split('\n').length} linjer | objekter ${o.objects} instanser ${o.instances} | ${o.avgMs.toFixed(2)} ms | ${o.kbPerFrame} kB/bilde | ting ${o.things.length} | lyder ${o.plays} | klikk ${o.clicks}`);
  for (const e of o.errors) console.log('   ✗ ' + e); for (const e of new Set(o.warn)) console.log('   ! ' + e);
}
if (process.argv.includes('--plan') && !bad) {
  const out = {}; for (const m of TEMPLATES) {
    const P = createPlanner(), rt = makeRuntime(x => { if (x.t === 'ops') P.feed(x.ops); }, { seed: 7 }), N = Object.keys(things); new Function('room', ...N, m.code)(d => rt.room(d), ...N.map(k => things[k])); rt.msg({ t: 'start' }); for (let i = 1; i < 120; i++) rt.msg({ t: 'tick', time: i / 60, player: { x: 0, z: 5 } });
    const c = [], q = v => Math.round(v * 20) || 0; out[m.id] = { c, d: P.marks(330).map(k => { let j = c.indexOf(k.c); if (j < 0) j = c.push(k.c) - 1; return [q(k.x), q(k.z), Math.max(1, q(k.w)), Math.max(1, q(k.d)), q(k.a), j, 'bolt'.indexOf(k.k), ...(k.pts ? [k.pts.map(v => v.map(q))] : [])]; }) };
  }
  const f = new URL('../src/templates.js', import.meta.url), s = fs.readFileSync(f, 'utf8').split('\n// --- planer')[0]; fs.writeFileSync(f, s + '\n// --- planer: laget av node test/templates.mjs --plan. [x, z, bredde, dybde, vinkel] i 1/20 meter, farge, form.\nconst PLANS = {\n' + Object.entries(out).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`).join('\n') + '\n};\nfor (const t of TEMPLATES) t.plan = PLANS[t.id];\n'); console.log('Planene er tegnet på nytt.');
}
process.exit(bad ? 1 : 0);
