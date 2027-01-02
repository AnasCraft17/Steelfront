// A geometry let go while another vehicle still shows it must reach the graphics card again before it is drawn (js/diet.js keepDrawn): the picture after a
// dispose gets a number of its own. An array dropped once it is on the card comes back by itself. Run: node tests/t112_redraw.mjs
import { setup } from './harness.js';
const { THREE } = await setup(), D = await import('../js/diet.js'); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'BAD ') + m); if (!c) bad++; };
// three.js in small: what is in the scene is sent once per number of picture, the number goes up between the scene and its shadows
const card = new Set(), noted = new Map(), send = (g, f) => { if (noted.get(g) !== f) { noted.set(g, f); card.add(g); } };
const r = { info: { render: { frame: 0 } }, shadows: true, render(list) { const I = this.info.render; for (const g of list) send(g, I.frame); I.frame++; if (this.shadows) for (const g of list) send(g, I.frame); return list.every(g => card.has(g)); } };
const body = new THREE.BufferGeometry(); body.addEventListener('dispose', () => card.delete(body));
r.render([body]); body.dispose(); r.shadows = false; ok(!r.render([body]), 'the fault: without the guard a body let go after a picture with shadows is not sent');
D.keepDrawn(r); r.shadows = true; r.render([body]); r.render([body]); body.dispose(); r.shadows = false; ok(r.render([body]), 'with the guard it is'); const f = r.info.render.frame; r.render([body]); ok(r.info.render.frame === f + 1, 'nothing let go: numbered as ever');
// dropped arrays
const make = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2]); return g; }, had = globalThis.window; globalThis.window = globalThis.window || {};
const g = D.upload(make(), make), P = g.attributes.position; P.onUploadCallback(); g.index.onUploadCallback(); ok(D.thin(g), 'on the card: the arrays are dropped'); ok(P.array.length === 9 && P.getX(1) === 1 && g.index.array.length === 3 && !D.thin(g), 'asked for: they are there again');
P.onUploadCallback(); g.index.onUploadCallback(); ok(D.lost() === 1 && !D.thin(g), 'the card was taken away: made again'); if (had === undefined) delete globalThis.window;
console.log(bad ? 'FAILED ' + bad : 'ok redraw'); process.exit(bad ? 1 : 0);
