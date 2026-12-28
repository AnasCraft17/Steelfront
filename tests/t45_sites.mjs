// The training places: every target distance in sight from the firing line, convoy ground and course clear of scenery, trees and
// houses solid, and nothing left behind when the place changes. Run: node tests/t45_sites.mjs
import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game, world, terrain } = await setup(), THREE = await import('three'), { TestMode, TEST_FP: FP, ANGLES, COUNTS, GAPS } = await import('../js/testmode.js'), { KIT } = await import('../js/ruinkit.js'), { SITES, siteLayout, siteFree } = await import('../js/sites.js'), D = [100, 250, 500, 1000, 1500, 2000];
game.terrain = terrain; game.weather = 'clear'; game.setWeather = w => { game.weather = w; }; const solids = () => [...world.phash.values()].flat().filter(o => o.site).length;
for (const part of ['range', 'susp']) { const t = new TestMode(game, part);  t.types = () => [{ id: 'm1', name: 'M1' }]; ok(t.sites.length === (part === 'range' ? 6 : 5), `${part}: ${t.sites.length} places`);
  t.sites.forEach((S, i) => { t.si = i; const t0 = performance.now(); t.setSite(); const ms = performance.now() - t0, bad = []; let tris = 0, draws = 0;
    t.env.traverse(o => { if (o.isInstancedMesh && o.userData.keep) { draws++; tris += o.count * o.geometry.attributes.position.count / 3; } });
    const L = part === 'range' ? siteLayout(S, part, D, 380, -140, 2220) : siteLayout(S, part, D, 260, -208, 552);
    if (part === 'range') { const y0 = terrain.heightAt(FP.x, FP.z) + 2.1; for (const d of D) for (const w of [-6, 0, 6]) { const y1 = terrain.heightAt(FP.x + w, FP.z + d) + 1.3, a = new THREE.Vector3(FP.x, y0, FP.z), v = new THREE.Vector3(w, y1 - y0, d), R = v.length(); let low = 9; for (let k = 5; k < d - 3; k += 2) low = Math.min(low, y0 + (y1 - y0) * k / d - terrain.heightAt(FP.x + w * k / d, FP.z + k)); if (low < 0.15) bad.push(`${d} m hidden by the ground (${low.toFixed(2)})`); if (world.raycast(a, v.normalize(), R - 4)) bad.push(d + ' m hidden by scenery'); }
      if (Math.abs(terrain.heightAt(FP.x, FP.z + 15) - terrain.heightAt(FP.x, FP.z)) > 0.05) bad.push('firing line not level'); }
    else for (let x = 3800; x < 4200; x += 5) for (const z of [-15, 0, 15]) if (terrain.heightAt(x, z) !== 0) bad.push('course not level');
    if (part === 'range') { const pl = t.place, B = L.blds.map(([k, u, w]) => [FP.x + w, FP.z + u, Math.hypot(KIT[k].size.sx, KIT[k].size.sz) / 2]).concat(L.trees.map(([u, w]) => [FP.x + w, FP.z + u, 0.5])); t.place = () => {}; let near = 99; // every formation, standing and driving
      const see = (x, z) => { for (const b of B) near = Math.min(near, Math.hypot(b[0] - x, b[1] - z) - b[2]); };
      for (t.di = 0; t.di < 6; t.di++) for (t.ai = 0; t.ai < 9; t.ai++) for (t.oi = 0; t.oi < 5; t.oi++) { if (ANGLES[t.ai] === undefined) continue; t.ni = COUNTS.length - 1; t.gi = GAPS.length - 1; for (const mv of [false, true]) { t.moving = mv; try { t.placeTarget(); } catch (e) { bad.push(e.message); } for (const m of t.men) see(m.x, m.z); if (mv && t.oi < 2) for (let s = 0; s < t.loop.len; s += 8) for (const l of [-6, 6]) { const p = t.onLoop(s, l); see(p.x, p.z); } } }
      t.place = pl; t.men = []; t.di = t.ai = t.oi = t.ni = t.gi = 0; if (near < 3.5) bad.push('scenery ' + near.toFixed(1) + ' m from a target'); }
    ok(!bad.length && solids() >= L.trees.length + L.blds.length && tris < 400000, `${part} ${S.id}: ${L.blds.length} buildings, ${L.trees.length} trees, ${Math.round(tris / 1000)}k triangles in ${draws} draws, ${ms.toFixed(0)} ms ${[...new Set(bad)].slice(0, 4)}`); });
  t.clearSite(); ok(solids() === 0 && !world.siteTrees && game.weather === (part ? game.weather : ''), 'all gone again'); terrain.zone = null; }
ok(!siteFree('range', 500, 0, 5, D) && siteFree('range', 750, 60, 10, D), 'the convoys have their ground');
process.exit();
