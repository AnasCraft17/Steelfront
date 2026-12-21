import { loadGLB } from './glb.js';
import { prepareModel } from '../tankgame/js/tank.js';
import fs from 'fs';
const m = prepareModel(loadGLB('/mnt/user-data/uploads/7e1c04fc-21_Tank_M1_Abrams.glb'));
const out = {};
for (const [k, P] of Object.entries(m.parts)) { if (!(k.startsWith('wheelL') || k === 'trackL')) continue; const pts = []; for (const { geo } of P.geos) { const p = geo.attributes.position; for (let i = 0; i < p.count; i += 3) pts.push([(p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3]); } out[k] = pts; }
fs.writeFileSync('/tmp/cls.json', JSON.stringify(out));
