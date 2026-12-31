// The row for a new redeem code in js/redeem.js: node tools/redeem_code.mjs <code> <xp> <cr>. Do not commit the code itself: the repository is public.
import { mark } from '../js/redeem.js';
const [code, xp, cr] = process.argv.slice(2); if (!code || !(+xp >= 0) || !(+cr >= 0)) { console.log('node tools/redeem_code.mjs <code> <xp> <cr>'); process.exit(1); }
console.log(`  { h: '${mark(code)}', xp: ${+xp}, cr: ${+cr} },`);
