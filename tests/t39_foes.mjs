// The AI's vehicles come in the class of the player's. Run: node tests/t39_foes.mjs
import './harness.js'; const B = await import('../js/builder.js'), { classOf, eraOf, foesOf, CLASSES } = await import('../js/classes.js'); const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } };
const all = ['m1', ...Object.keys(B.PRESETS).filter(k => !B.NO_AI.includes(k))]; let n = 0;
for (const c of ['modern', 'old']) { const L = foesOf(c, all); n += L.length; ok(L.length >= 5, `${c}: ${L.length} types`); ok(L.every(k => eraOf(k) === c), c + ' mixed'); console.log(c, L.join(' ')); }
ok(n === all.length, 'every type belongs to one class'); if (!process.exitCode) console.log('ok foes');
