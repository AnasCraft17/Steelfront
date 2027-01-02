// Writes js/techfacts.js: the figures the tech tree shows of every vehicle as it comes. Run it after a vehicle's design or the gun data changed
// (tests/t103_techlight.mjs tells): node tools/techfacts.mjs
import fs from 'fs'; import { setup } from '../tests/harness.js'; await setup(); const { NODES } = await import('../js/tech.js'), { rawFacts } = await import('../js/techtree.js'), B = await import('../js/builder.js');
const L = Object.keys(NODES).map(id => `  ${/^\w+$/.test(id) && !/^\d/.test(id) ? id : `'${id}'`}: ${JSON.stringify(rawFacts(id))},`);
fs.writeFileSync(new URL('../js/techfacts.js', import.meta.url), `// Made by tools/techfacts.mjs, not by hand: [tonnes, hp, gun, penetration mm, reload s, front armour mm, engine] of every vehicle as it comes.\nexport const FACTS = {\n${L.join('\n')}\n};\n`); console.log(L.length, 'vehicles'); process.exit();
