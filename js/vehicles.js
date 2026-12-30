// Parked vehicles:
//  * roadside parking bays in the city: perpendicular stalls (2.6 m x 5.5 m, white lines on asphalt) straight off
//    the main roads, as in front of Indonesian shop-houses; ~65 % taken by the low-poly street cars (cars.glb).
//  * a military motor pool in the base: rows of 2.5-ton 6x6 supply trucks (cargo with canvas tilt, and fuel
//    tankers) and UAZ-469 style jeeps (CC0 model, uaz.glb), parked nose-out as on a real vehicle park.
// The supply truck is built here to the real M35A2 proportions (6.7 m long, 2.4 m wide, 2.9 m with the tilt,
// 1.1 m tyres, single front axle and a rear tandem) because no free (CC0) realistic military truck model exists.
// All of them are world 'car' props: shells and blasts set them on fire, tanks crush them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wildWrecks } from './wild.js';
import { dirtDist, roadDist, ROADS, AREAS, LAYOUT } from './terrain.js';
import { cityWrecks } from './citybits.js';
import { mergedClone } from './modelbld.js';
import { inOtherRoad, onBridge } from './roads.js';

let seed = 9137; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- 2.5-ton 6x6 truck (front = +z, ground at y 0)
const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return g.toNonIndexed(); };
const cyl = (r, w, x, y, z, seg = 14) => { const g = new THREE.CylinderGeometry(r, r, w, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return g.toNonIndexed(); };
let TRUCK = null;
function truckParts() {
  if (TRUCK) return TRUCK;
  const R = 0.55, axles = [2.05, -1.35, -2.6]; // front axle, rear tandem (z, metres from the centre)
  const paint = [], canvas = [], dark = [], rubber = [], glass = [], tank = [];
  // chassis rails and bumper
  dark.push(box(0.9, 0.25, 6.3, 0, 0.85, -0.15), box(2.3, 0.22, 0.2, 0, 0.75, 3.15));
  // bonnet, radiator grille guard, flat front fenders
  paint.push(box(1.15, 0.75, 1.55, 0, 1.4, 2.25), box(2.35, 0.08, 1.4, 0, 1.12, 2.3), box(0.3, 0.5, 1.4, 1.0, 0.9, 2.3), box(0.3, 0.5, 1.4, -1.0, 0.9, 2.3));
  dark.push(box(1.0, 0.65, 0.06, 0, 1.38, 3.04)); // grille
  for (const s of [-1, 1]) dark.push(box(0.2, 0.2, 0.08, s * 0.75, 1.3, 3.06)); // headlights (blackout)
  // cab: lower body, open door frames, flat windscreen, canvas soft top
  paint.push(box(2.1, 0.95, 1.35, 0, 1.55, 0.85), box(2.1, 0.05, 0.05, 0, 2.8, 1.45));
  for (const s of [-1, 1]) paint.push(box(0.06, 0.8, 0.06, s * 1.02, 2.4, 1.48), box(0.06, 0.8, 0.06, s * 1.02, 2.4, 0.2));
  glass.push(box(1.95, 0.72, 0.03, 0, 2.38, 1.5));
  const cabTop = [box(2.12, 0.08, 1.35, 0, 2.84, 0.85), box(2.12, 0.75, 0.05, 0, 2.45, 0.18)];
  // rear: flatbed with drop sides (cargo) — the tilt / tank are added per variant
  paint.push(box(2.35, 0.12, 4.0, 0, 1.18, -1.85));
  for (const s of [-1, 1]) paint.push(box(0.06, 0.55, 4.0, s * 1.15, 1.5, -1.85));
  paint.push(box(2.35, 0.55, 0.06, 0, 1.5, -3.83), box(2.35, 0.55, 0.06, 0, 1.5, 0.13));
  // fuel-tanker variant: elliptic tank on the bed
  { const t = new THREE.CylinderGeometry(1.0, 1.0, 3.7, 18); t.rotateX(Math.PI / 2); t.scale(1.05, 0.78, 1); t.translate(0, 1.95, -1.85); tank.push(t.toNonIndexed());
    tank.push(box(0.5, 0.15, 0.5, 0, 2.75, -1.2), box(0.5, 0.15, 0.5, 0, 2.75, -2.5)); }
  // canvas tilt over the bows
  { const c = []; c.push(box(2.32, 0.06, 3.95, 0, 2.95, -1.85));
    for (const s of [-1, 1]) c.push(box(0.05, 1.25, 3.95, s * 1.16, 2.35, -1.85));
    c.push(box(2.32, 1.25, 0.05, 0, 2.35, 0.12)); c.push(box(2.32, 0.7, 0.05, 0, 2.6, -3.82)); // rear flap rolled half up
    for (let i = 0; i < 4; i++) c.push(box(2.36, 0.07, 0.07, 0, 2.97, -0.2 - i * 1.25)); // bows showing through
    canvas.push(...c); }
  // wheels: single fronts, dual rears; spare and fuel can
  for (const z of axles) for (const s of [-1, 1]) {
    const dual = z < 0, xs = dual ? [s * 0.82, s * 1.08] : [s * 0.98];
    for (const x of xs) { rubber.push(cyl(R, 0.28, x, R, z, 16)); dark.push(cyl(R * 0.5, 0.3, x, R, z, 10)); }
  }
  dark.push(box(0.2, 0.55, 0.9, 1.2, 1.1, 0.0)); // side tool box / battery
  paint.push(box(0.18, 0.4, 0.28, -1.22, 1.55, 0.35)); // jerrycan
  const merge = list => { const g = mergeGeometries(list); g.computeVertexNormals(); return g; };
  TRUCK = { paint: merge(paint), canvas: merge(canvas), cabTop: merge(cabTop), dark: merge(dark), rubber: merge(rubber), glass: merge(glass), tank: merge(tank) };
  return TRUCK;
}
const OLIVE = [0x4b5132, 0x545a38, 0x464b30], TAN = 0x6b6644;
function buildTruck(variant) {
  const P = truckParts(), g = new THREE.Group();
  const col = OLIVE[Math.floor(rnd() * OLIVE.length)];
  const mats = [
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.82, metalness: 0.15 }),
    new THREE.MeshStandardMaterial({ color: variant === 'fuel' ? col : TAN, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: 0x1d1f1a, roughness: 0.7, metalness: 0.4 }),
    new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: 0x223038, roughness: 0.1, metalness: 0.6 }),
  ];
  const parts = [[P.paint, 0], [variant === 'fuel' ? P.tank : P.canvas, variant === 'fuel' ? 0 : 1], [P.cabTop, 1], [P.dark, 2], [P.rubber, 3], [P.glass, 4]];
  for (const [geo, mi] of parts) { const m = new THREE.Mesh(geo, mats[mi]); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  return { g, mats };
}

// ---------------------------------------------------------------- world registration
function addVehicle(world, g, mats, x, z, rot, len, wid, h, extra = {}) {
  const y = world.T.heightAt(x, z);
  g.position.set(x, y, z); g.rotation.y = rot; world.group.add(g);
  const along = Math.abs(Math.cos(rot)) > 0.7; // length along z
  const o = { x, z, y, rot, g, body: { material: mats[0] }, mats, alive: true, kind: 'car', mil: true, hx: along ? wid / 2 : len / 2, hz: along ? len / 2 : wid / 2, h, burn: 0, ...extra };
  world.cars.push(o); world.pinsert(o, x, z); return o;
}
function blocked(world, x, z, hx, hz) {
  if (world.queryBlocks(x, z, Math.max(hx, hz) + 1).some(b => Math.abs(b.x - x) < b.hx + hx && Math.abs(b.z - z) < b.hz + hz)) return true;
  for (const o of world.queryProps(x, z, Math.max(hx, hz) + 8)) {
    if (!o.alive) continue;
    const ox = o.hx ?? 0.5, oz = o.hz ?? 0.5;
    if (Math.abs(o.x - x) < ox + hx && Math.abs(o.z - z) < oz + hz) return true;
  }
  return false;
}

// ---------------------------------------------------------------- roadside parking bays (city)
const STALL_W = 2.6, STALL_D = 5.5;
// top of a bay's asphalt pad (the pad is a 4 cm slab laid 10 cm over the highest of its corners and centre)
const padTop = (T, p) => Math.max(T.heightAt(p.cx - p.hx, p.cz - p.hz), T.heightAt(p.cx + p.hx, p.cz + p.hz), T.heightAt(p.cx, p.cz)) + 0.12;
function rubbleHeaps(world, scene, heaps) {
  // rubble heaps: broken concrete slabs, bricks and a few bent rebars, merged into one mesh (one draw call)
  if (heaps.length) {
    let vn = 0; const track = nn => { const c = nn.attributes.position.count, r = [vn, c]; vn += c; return r; }; // vertex range of each piece in the merged mesh (World.blastRubble)
    const hg = [], col = [], tmp = new THREE.Color();
    const PAL = [0x8d8a84, 0x77736c, 0x9c968b, 0xa39e94, 0x6e6a64, 0x8d8a84, 0x6f5b50, 0x7d6255, 0x5a5650];
    for (const h of heaps) {
      const n = 24 + Math.floor(rnd() * 10), solid = [], bars = [];
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 1.9 * h.s, w = 0.2 + rnd() * 1.0, hh = 0.1 + rnd() * 0.35, l = 0.2 + rnd() * 0.9;
        const up = Math.max(0, (1 - d / (2.0 * h.s)) * 0.75 * h.s); // a heap: higher in the middle
        const g = new THREE.BoxGeometry(w, hh, l), rx = (rnd() - 0.5) * 0.9, rz = (rnd() - 0.5) * 0.9, ry = rnd() * 3.14; g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry);
        g.translate(h.x + Math.cos(a) * d, h.y + up + hh * 0.3, h.z + Math.sin(a) * d);
        solid.push(world.rubble.piece(h.x + Math.cos(a) * d, h.y + up + hh * 0.3, h.z + Math.sin(a) * d, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YZX')), w / 2, hh / 2, l / 2, true)); // tanks drive over it
        const nn = g.toNonIndexed(); g.dispose(); tmp.setHex(PAL[Math.floor(rnd() * PAL.length)]).multiplyScalar(0.8 + rnd() * 0.35);
        const cc = new Float32Array(nn.attributes.position.count * 3); for (let k = 0; k < cc.length; k += 3) { cc[k] = tmp.r; cc[k + 1] = tmp.g; cc[k + 2] = tmp.b; }
        nn.setAttribute('color', new THREE.BufferAttribute(cc, 3)); hg.push(nn); solid[i].vr = track(nn);
      }
      world.rubbleHeaps = (world.rubbleHeaps || []).concat([{ s: solid, x: h.x, z: h.z, bars }]);
      for (let i = 0; i < 2; i++) { // rebar sticking out
        const g = new THREE.CylinderGeometry(0.02, 0.02, 1.1 + rnd() * 0.6, 4); g.rotateZ(0.6 + rnd() * 0.7); g.rotateY(rnd() * 6.28);
        g.translate(h.x + (rnd() - 0.5) * 1.2, h.y + 0.45 * h.s, h.z + (rnd() - 0.5) * 1.2); const nn = g.toNonIndexed(); g.dispose();
        const cc = new Float32Array(nn.attributes.position.count * 3).fill(0.22); nn.setAttribute('color', new THREE.BufferAttribute(cc, 3)); hg.push(nn); bars.push(track(nn));
      }
    }
    const m = new THREE.Mesh(mergeGeometries(hg), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    m.castShadow = m.receiveShadow = true; m.name = 'streetRubble'; world.streetRubble = m; scene.add(m);
  }
}
function parkingBays(world, scene) {
  if (LAYOUT) { const H = LAYOUT.WILD ? wildWrecks(world, rnd) : cityWrecks(world, rnd); rubbleHeaps(world, scene, H); return 0; } // the second map: wrecks and rubble along its streets
  const T = world.T, pads = [], lines = [], lots = world.reserved, heaps = [];
  const C = AREAS.find(a => a.id === 'city');
  // the two main roads (axis aligned) inside the city; bays every ~55 m, 9 stalls each, alternating sides
  const main = ROADS.filter(r => r.surf >= 0 && r.w >= 7 && !r.runway);
  for (const r of main) {
    const [[ax, az], [bx, bz]] = r.pts, L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx;
    let side = 1, k = 0;
    for (let s = -C.r * 0.85; s < C.r * 0.85; s += 52, k++) {
      side = k % 2 ? 1 : -1; if (Math.abs(s) < 22) continue;
      const stalls = [];
      for (let i = 0; i < 9; i++) {
        const t = s + (i - 4) * STALL_W, cx = dx * t + nx * side * (r.w + 0.3 + STALL_D / 2), cz = dz * t + nz * side * (r.w + 0.3 + STALL_D / 2);
        const hx = Math.abs(dx) > 0.5 ? STALL_W / 2 : STALL_D / 2, hz = Math.abs(dx) > 0.5 ? STALL_D / 2 : STALL_W / 2;
        if (inOtherRoad(cx, cz, r, 3) || onBridge(cx, cz) || blocked(world, cx, cz, hx + 0.3, hz + 0.3)) { stalls.push(null); continue; }
        stalls.push({ cx, cz, hx, hz, t });
      }
      const ok = stalls.filter(Boolean); if (ok.length < 3) continue;
      for (const st of ok) {
        lots.push({ x: st.cx, z: st.cz, hx: st.hx + 0.2, hz: st.hz + 0.2 });
        pads.push(st);
        // stall lines on both sides of the stall (perpendicular to the road)
        for (const e of [-1, 1]) lines.push({ x: dx * (st.t + e * STALL_W / 2) + nx * side * (r.w + 0.3 + STALL_D / 2), z: dz * (st.t + e * STALL_W / 2) + nz * side * (r.w + 0.3 + STALL_D / 2), along: Math.abs(dx) > 0.5 ? 'z' : 'x' });
        // a war-torn street: no parked cars, but rubble heaps from the shelled buildings in ~1/4 of the stalls and,
        // here and there (~7 %), the burnt-out wreck of a car (black, glass gone, sitting low on burst tyres)
        const r0 = rnd();
        if (r0 < 0.07) {
          const rot = (Math.abs(dx) > 0.5 ? 0 : Math.PI / 2) + (rnd() < 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 0.35;
          world.addCar(st.cx + (rnd() - 0.5) * 0.4, st.cz + (rnd() - 0.5) * 0.4, rot);
          const car = world.cars[world.cars.length - 1];
          if (car && car.g.parent && Math.abs(car.x - st.cx) < 1 && Math.abs(car.z - st.cz) < 1 && !car.wreck) {
            car.hx = Math.abs(dx) > 0.5 ? 0.95 : 2.3; car.hz = Math.abs(dx) > 0.5 ? 2.3 : 0.95;
            car.y = car.g.position.y = padTop(T, st) + 0.005;
            world.wreckCar(car, rnd);
          }
        } else if (r0 < 0.32) heaps.push({ x: st.cx, z: st.cz, y: padTop(T, st), s: 0.8 + rnd() * 0.5 });
      }
    }
  }
  rubbleHeaps(world, scene, heaps);
  // meshes: asphalt pads (slightly darker than the road), white stall lines
  const pg = [], lg = [];
  for (const p of pads) { const y = padTop(T, p) - 0.02; pg.push(box(p.hx * 2 + 0.02, 0.04, p.hz * 2 + 0.02, p.cx, y, p.cz)); }
  for (const l of lines) { const y = T.heightAt(l.x, l.z) + 0.13; lg.push(l.along === 'z' ? box(0.12, 0.02, STALL_D - 0.4, l.x, y, l.z) : box(STALL_D - 0.4, 0.02, 0.12, l.x, y, l.z)); }
  const out = new THREE.Group();
  if (pg.length) { const m = new THREE.Mesh(mergeGeometries(pg), new THREE.MeshStandardMaterial({ color: 0x2f3032, roughness: 0.95 })); m.receiveShadow = true; out.add(m); }
  if (lg.length) { const m = new THREE.Mesh(mergeGeometries(lg), new THREE.MeshStandardMaterial({ color: 0xdedbd0, roughness: 0.7 })); m.receiveShadow = true; out.add(m); }
  scene.add(out);
  // the pads are 12 cm above the ground: tanks and debris must stand on them, not sink in (World.groundAt)
  world.pads = (world.pads || []).concat(pads.map(p => ({ x: p.cx, z: p.cz, hx: p.hx + 0.01, hz: p.hz + 0.01, top: padTop(T, p) })));
  return pads.length;
}

// ---------------------------------------------------------------- military motor pool (base)
function motorPool(world) {
  const B = AREAS.find(a => a.id === 'base'); if (!B) return { trucks: 0, jeeps: [], truckList: [] }; // (no base on the third map)
  // keep clear of where the model buildings (hangar, workshop, containers) go: see World.addModelBuildings
  const avoid = [[B.x + 60, B.z + 45, 40], [B.x - 70, B.z + 60, 34], [B.x + 22, B.z - 75, 26]];
  // never on a road or in the way of one: the whole footprint stays 3 m off the asphalt and 1.5 m off a dirt track
  const offRoad = (x, z, hx, hz) => { for (const i of [-1, -0.5, 0, 0.5, 1]) for (const k of [-1, -0.5, 0, 0.5, 1]) if (roadDist(x + i * hx, z + k * hz, true).d < 3 || dirtDist(x + i * hx, z + k * hz) < 1.5) return false; return true; };
  const free = (x, z, hx, hz) => !world.reserved.some(q => Math.abs(q.x - x) < q.hx + hx && Math.abs(q.z - z) < q.hz + hz);
  const clear = (x, z, hx, hz) => offRoad(x, z, hx, hz) && free(x, z, hx, hz) && world.dry(x, z, hx + 1, hz + 1) && !avoid.some(([ax, az, r]) => Math.abs(ax - x) < r + hx && Math.abs(az - z) < r + hz) && !blocked(world, x, z, hx + 0.6, hz + 0.6);
  const out = { trucks: 0, jeeps: [], truckList: [] };
  // two rows of trucks side by side (3.6 m apart), nose out, plus a row of jeeps; try a few anchor points
  const anchors = [[B.x - 30, B.z - 20], [B.x + 10, B.z + 5], [B.x - 50, B.z - 45], [B.x + 30, B.z - 30], [B.x - 10, B.z + 30]];
  for (let r = 20; r <= 90; r += 14) for (let a = 0; a < 12; a++) anchors.push([B.x + Math.cos(a * 0.52) * r, B.z + Math.sin(a * 0.52) * r]); // fallback spots
  let rows = 0;
  const jeepsAt = [[B.x - 7, B.z + 48], [B.x - 20, B.z + 48], [B.x - 30, B.z + 52]]; // behind the trucks, clear of the hangar doors
  for (let i = 0; i < anchors.length; i++) {
    if (rows === 2 && jeepsAt.length) { anchors.splice(i, 0, ...jeepsAt); jeepsAt.length = 0; }
    const [ax, az] = anchors[i];
    if (rows >= 3) break;
    const kind = rows === 2 ? 'jeep' : 'truck', n = kind === 'jeep' ? 6 : 7, pitch = kind === 'jeep' ? 3.0 : 3.6, len = kind === 'jeep' ? 4.0 : 8.0, wid = kind === 'jeep' ? 1.8 : 2.4;
    const spots = []; for (let i = 0; i < n; i++) spots.push([ax + (i - (n - 1) / 2) * pitch, az]);
    if (!spots.every(([x, z]) => clear(x, z, wid / 2 + 0.3, len / 2 + 0.3))) continue;
    world.reserved.push({ x: ax, z: az, hx: n * pitch / 2 + 1, hz: len / 2 + 4 });
    for (const [x, z] of spots) {
      if (rnd() < 0.12) continue; // a gap: one vehicle is out
      const rot = (rnd() - 0.5) * 0.04; // nose out (+z), lined up
      if (kind === 'truck') { const v = buildTruck(rows === 1 && rnd() < 0.45 ? 'fuel' : 'cargo'); const o = addVehicle(world, v.g, v.mats, x, z, rot, 6.7, 2.4, 2.9); o.row = rows; out.truckList.push(o); out.trucks++; }
      else { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x4b5132, roughness: 0.8 }); g.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.9, 4.0).translate(0, 1.0, 0), m)); out.jeeps.push(addVehicle(world, g, [m], x, z, rot, 4.0, 1.8, 2.0)); }
    }
    rows++;
  }
  return out;
}

export class Vehicles {
  constructor(world, scene) {
    this.w = world; world.reserved = world.reserved || [];
    this.bays = parkingBays(world, scene);
    this.pool = motorPool(world);
  }
  // realistic textured trucks (trucks.glb, CC0 from mint.gg) replace the procedural placeholders once loaded:
  // 'mil_truck_a' (M35-style 2.5 t, 6.9 m) in the first row, 'mil_truck_b' (KrAZ-style 6x6, 8.0 m) in the second
  setTruckModels(gltf) {
    gltf.scene.updateMatrixWorld(true); const T = { a: gltf.scene.getObjectByName('mil_truck_a'), b: gltf.scene.getObjectByName('mil_truck_b') }; if (!T.a || !T.b) return 0;
    const fit = (src, len) => { const bb = new THREE.Box3().setFromObject(src), sz = bb.getSize(new THREE.Vector3()), s = len / sz.z;
      return { src, s, x: -(bb.min.x + bb.max.x) / 2 * s, y: -bb.min.y * s, z: -(bb.min.z + bb.max.z) / 2 * s, w: sz.x * s, h: sz.y * s }; };
    const F = { a: fit(T.a, 6.9), b: fit(T.b, 8.0) }; let k = 0;
    for (const o of this.pool.truckList) {
      const f = o.row === 0 ? F.a : F.b, g = mergedClone(f.src), mats = new Map();
      g.traverse(m => { if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true; if (!mats.has(m.material)) { const c = m.material.clone(); c.color.setRGB(0.5, 0.5, 0.46).multiplyScalar((o.row === 0 ? 0.72 : 0.92) + (k % 3) * 0.05); c.roughness = Math.max(c.roughness, 0.75); c.metalness = Math.min(c.metalness, 0.2); mats.set(m.material, c); } m.material = mats.get(m.material); });
      g.position.set(f.x, f.y, f.z); g.scale.multiplyScalar(f.s);
      for (const c of [...o.g.children]) o.g.remove(c);
      o.g.add(g); o.mats = [...mats.values()]; o.body = { material: o.mats[0] }; o.h = f.h;
      const along = Math.abs(Math.cos(o.rot)) > 0.7, L = o.row === 0 ? 6.9 : 8.0; o.hx = along ? f.w / 2 : L / 2; o.hz = along ? L / 2 : f.w / 2; k++;
    }
    this.w.newCars = true;
    return k;
  }
  // the UAZ model arrives later (uaz.glb): put it into the placeholder jeeps
  setJeepModel(gltf) {
    const src = gltf.scene.getObjectByName('mil_uaz') || gltf.scene; if (!src) return 0;
    const bb = new THREE.Box3().setFromObject(src), sz = bb.getSize(new THREE.Vector3());
    const long = sz.z >= sz.x ? 'z' : 'x', s = 4.03 / Math.max(sz.x, sz.z); // UAZ-469: 4.03 m long
    for (const o of this.pool.jeeps) {
      const g = mergedClone(src), mats = new Map();
      g.traverse(m => { if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true; if (!mats.has(m.material)) { const c = m.material.clone(); if (/paint/i.test(c.name)) c.color.setHex(0x3d4228); c.roughness = Math.max(c.roughness, 0.5); mats.set(m.material, c); } m.material = mats.get(m.material); });
      const holder = new THREE.Group(); holder.add(g); g.scale.setScalar(s); if (long === 'x') holder.rotation.y = Math.PI / 2;
      g.position.y = -bb.min.y * s; g.position.x = -(bb.min.x + bb.max.x) / 2 * s; g.position.z = -(bb.min.z + bb.max.z) / 2 * s;
      for (const c of [...o.g.children]) o.g.remove(c);
      o.g.add(holder); o.mats = [...mats.values()]; o.body = { material: o.mats[0] };
    }
    this.w.newCars = true; return this.pool.jeeps.length;
  }
}
