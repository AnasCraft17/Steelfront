// Every mode on the "Pilih mode" screen has its picture (tools/mode_pics.mjs), and none is heavy. Run: node tests/t104_modepics.mjs
import fs from 'fs'; const src = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), at = src.indexOf('const MODES = ['), L = src.slice(at, src.indexOf('\n];', at)).split('\n').filter(l => /\{ id: '/.test(l) && !/hidden: true/.test(l)).map(l => l.match(/id: '(\w+)'/)[1]);
let bad = 0; if (L.length < 13) { bad++; console.log('BAD modes', L.length); }
for (const id of L) { const f = new URL(`../assets/ui/modes/${id}.webp`, import.meta.url), n = fs.existsSync(f) ? fs.statSync(f).size : 0; if (n < 4000 || n > 45000) { bad++; console.log('BAD', id, n); } }
console.log(bad ? bad + ' failed' : 'ok modepics ' + L.length); process.exit(bad ? 1 : 0);
