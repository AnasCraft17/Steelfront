import { setup } from './harness.js';
import fs from 'fs';
const E = await setup();
fs.writeFileSync('/tmp/surf.bin', Buffer.from(E.terrain.s)); fs.writeFileSync('/tmp/h.bin', Buffer.from(E.terrain.h.buffer));
const b = E.world.blocks.filter(b => b.gj === 0 || b.deck).map(b => [b.x, b.z]); fs.writeFileSync('/tmp/blocks.json', JSON.stringify(b));
