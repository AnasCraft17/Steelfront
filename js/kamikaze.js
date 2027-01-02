// What the Bereg battery's command post can do in a fight (prof.cpost; the parts on its roof: postkit.js).
// Radar: for RADAR_T seconds its antenna goes up and turns, and every enemy within RADAR_R metres is on the map of its whole team, behind hills too.
// Attack drones: KAM_N of them leave the launcher one at a time. The player flies his own with a drag (camera behind it or in its nose, CFG.kamCam), or
// lets it go: it cruises on, and if the sight was locked on or the radar showed somebody near the aim it finds and dives onto him by itself.
// In flight a drone is a projectile of the ballistics (p.drone, flown here instead of in missile.js), so hits, blast and the network work as for a missile.
import * as THREE from 'three';
import { S as CFG, save } from './config.js';
export const RADAR_R = 2500, RADAR_T = 25, RADAR_CD = 45, KAM_N = 4, KAM_CD = 8, KAM_LIFE = 60, KAM_V = 58;
const CRUISE = 38, DIVE = 150, OFF = 0.6, HOLD = 2.2, UPT = 1.6, TURN = 1.15, E = 15 * Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), F = V(), Q = V(), D = V(), AX = V(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), lim = (v, m) => Math.max(-m, Math.min(m, v));
const flat = v => Math.atan2(v.x, v.z), rise = v => Math.asin(Math.max(-1, Math.min(1, v.y / (v.length() || 1)))), dirOf = (out, yaw, pitch) => { const c = Math.cos(pitch); return out.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c); };
export const dronesLeft = t => t.kamN ?? KAM_N;

// ---------------- on the vehicle
export function setupPost(t, parts, mk) { // (the radar turns round its foot; a drone's nose stands in each cell until it is gone)
  const r = new THREE.Group(), p = parts.radar.pivot; r.position.copy(p); t.body.add(r); mk('radar', r).position.copy(p).negate();
  t.post = { rad: r, y0: p.y, up: 0, radT: 0, radCd: 0, kamCd: 0, noses: [0, 1, 2, 3].map(i => mk('kam' + i, t.body)) };
}
export function stepPost(t, dt) { // every frame, on every machine
  const q = t.post; if (!q) return; q.radCd = Math.max(0, q.radCd - dt); q.kamCd = Math.max(0, q.kamCd - dt); if (!t.alive) q.radT = 0; q.radT = Math.max(0, q.radT - dt);
  const on = q.radT > 0; q.up = Math.max(0, Math.min(1, q.up + (on ? dt : Math.abs(q.rad.rotation.y) < 0.05 ? -dt : 0) / UPT)); const u = q.up * q.up * (3 - 2 * q.up); q.rad.position.y = q.y0 + u;
  if (on && q.up > 0.5) q.rad.rotation.y = wrap(q.rad.rotation.y + dt * 2.6); else if (!on && q.rad.rotation.y) { const a = wrap(q.rad.rotation.y), s = Math.min(Math.abs(a), dt * 2.6); q.rad.rotation.y = a - Math.sign(a) * s; }
  const n = dronesLeft(t); q.noses.forEach((m, i) => { if (m) m.visible = i >= KAM_N - n; });
}
export function showPost(t, dt) { const q = t && t.post; if (!q) return; q.up = Math.min(1, q.up + dt / UPT); q.rad.position.y = q.y0 + q.up * q.up * (3 - 2 * q.up); if (q.up >= 0.5) q.rad.rotation.y = wrap(q.rad.rotation.y + dt * 1.3); } // in the lobby and the garage: up, and going round
export const radarOn = t => !!(t.post && t.post.radT > 0 && t.post.up >= 1 && t.alive);
// ---------------- the buttons
export function useRadar(g) {
  const P = g.player, q = P && P.post; if (!q || !P.alive) return; if (q.radT > 0) return;
  if (q.radCd > 0) { g.msg(`Radar siap dalam ${Math.ceil(q.radCd)} dtk`, 1.4); g.audio.click(); return; }
  startRadar(P); g.msg('Radar menyala · musuh terlihat di peta', 2.5); for (const [f, t] of [[1150, 0], [1550, 160]]) setTimeout(() => g.audio.tone(null, { freqs: [f], dur: 0.12, vol: 0.12, own: true }), t);
  g.support.tell({ k: 'radar', x: Math.round(P.pos.x), z: Math.round(P.pos.z) });
}
export function startRadar(t) { if (t && t.post) { t.post.radT = RADAR_T + UPT; t.post.radCd = RADAR_T + RADAR_CD; } }
export function useKam(g) {
  const P = g.player, q = P && P.post; if (!q || !P.alive) return; const K = g.kd;
  if (K && K.p.alive) { K.ride = !K.ride; g.audio.click(); g.msg(K.ride ? 'Kamera drone' : 'Drone terbang sendiri', 1.6); return; }
  if (dronesLeft(P) <= 0) { g.msg('Drone kamikaze habis · isi ulang di base', 2); g.audio.click(); return; }
  if (q.kamCd > 0) { g.msg(`Drone siap dalam ${Math.ceil(q.kamCd)} dtk`, 1.4); g.audio.click(); return; }
  const to = pickTarget(g), { pos, dir } = cell(P, KAM_N - dronesLeft(P)), p = g.ballistics.spawn(P, 'KAM', pos, dir.clone().multiplyScalar(24)); gone(g, P, pos, dir, true);
  g.kd = { P, p, to, yaw: g.camYaw ?? flat(dir), pitch: 0.1, man: false, ride: true, end: HOLD, cam: pos.clone().addScaledVector(dir, -8).setY(pos.y + 2), dir: dir.clone() };
  g.msg(to ? 'Drone mengejar target · geser layar untuk ambil alih' : 'Geser layar untuk mengemudikan drone', 3);
}
// where a drone leaves from, and which way
export function cell(t, i) {
  const m = t.post.noses[Math.max(0, Math.min(KAM_N - 1, i))]; t.root.updateWorldMatrix(true, true); const dir = V(0, Math.sin(E), Math.cos(E)).transformDirection(t.body.matrixWorld), pos = V(); let k = null; if (m) m.traverse(o => { if (!k && o.isMesh) k = o; });
  if (k && k.geometry) { if (!k.geometry.boundingBox) k.geometry.computeBoundingBox(); k.geometry.boundingBox.getCenter(pos).applyMatrix4(k.matrixWorld); } else pos.copy(t.root.position).setY(t.y + 4.5); return { pos: pos.addScaledVector(dir, 1.6), dir };
}
// one is away: fire and smoke of its booster, one fewer in the launcher (also for the vehicles of others)
export function gone(g, t, pos, dir, own) {
  if (!t) return; if (!own && dronesLeft(t) <= 0) t.kamN = KAM_N; /* (his machine counts; he has been at the base) */ t.kamN = Math.max(0, dronesLeft(t) - 1); if (t.post) t.post.kamCd = KAM_CD;
  g.fx.launch(pos, dir, pos.clone().addScaledVector(dir, -3.2), 0.55); g.audio.rocket(pos, !!own, 0.5); if (own) { if (g.shake) g.shake(0.15); if (g.stats) g.stats.shots++; }
}
// the one the sight is locked on, or the radar's contact nearest to where the player looks
function pickTarget(g) {
  const P = g.player, L = g.support.lock; if (L && L.t.alive) return L.t; if (!radarOn(P)) return null; let best = null, ba = 0.6;
  for (const t of g.tanks) { if (!t.alive || t.team === P.team || t.netHidden || !g.battery.radar(t)) continue; const a = Math.abs(wrap(Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z) - g.camYaw)) + Math.hypot(t.pos.x - P.pos.x, t.pos.z - P.pos.z) / 20000; if (a < ba) { ba = a; best = t; } } return best;
}
// ---------------- flying
// where the player's own drone shall go: by hand, onto its target, or straight on at its cruising height
function pilot(g, K) {
  const p = K.p, o = K.P, T = K.to; if (T && !T.alive) K.to = null;
  if (K.man) { K.pitch = Math.max(-1.45, K.pitch); dirOf(D, K.yaw, K.pitch); }
  else {
    let h = 1e9; if (K.to) { Q.copy(T.root.position); Q.y += 1.2; h = Math.hypot(Q.x - p.pos.x, Q.z - p.pos.z); K.yaw = Math.atan2(Q.x - p.pos.x, Q.z - p.pos.z); }
    if (h < DIVE || K.dive && K.to) { K.dive = true; D.copy(Q).sub(p.pos).normalize(); } else { const W = g.world, s = 70, top = Math.max(W.groundAt(p.pos.x, p.pos.z, 400), W.groundAt(p.pos.x + Math.sin(K.yaw) * s, p.pos.z + Math.cos(K.yaw) * s, 400)); dirOf(D, K.yaw, Math.max(-0.22, Math.min(0.5, (top + CRUISE - p.pos.y) * 0.025))); }
  }
  (o.misDir || (o.misDir = V())).copy(D); o.lastMis = p;
}
export function flyDrone(g, p, dt) { // one step of any drone: it turns towards Tank.misDir (the player's own: pilot; others': the network), faster downhill
  const o = p.owner, sp = p.vel.length() || 1; if (p.life > KAM_LIFE) { p.alive = false; return; } if (g.kd && g.kd.p === p) pilot(g, g.kd);
  F.copy(p.vel).divideScalar(sp); const want = Math.max(46, Math.min(84, KAM_V - F.y * 30)), v = sp + lim(want - sp, (sp < 46 ? 34 : 14) * dt), yaw0 = flat(F);
  if (p.life > 0.45 && o && o.alive && o.misDir) { const a = Math.acos(Math.max(-1, Math.min(1, F.dot(o.misDir)))); if (a > 1e-4) { AX.crossVectors(F, o.misDir); if (AX.lengthSq() < 1e-8) AX.set(0, 1, 0); F.applyAxisAngle(AX.normalize(), Math.min(a, TURN * dt)); } }
  else if (!o || !o.alive) { F.y -= 0.05 * dt; F.normalize(); } // (nobody at the controls: it sinks)
  p.bank = (p.bank || 0) + (lim(wrap(flat(F) - yaw0) / Math.max(dt, 1e-3) * 1.1, 1) - (p.bank || 0)) * Math.min(1, dt * 5); p.vel.copy(F).multiplyScalar(v);
}
// ---------------- what one looks like: a small delta with fins at its tips and a pusher propeller, nose to +z
let MESH = null;
export function droneMesh(scene) {
  if (!MESH) {
    const M = MESH = {}, skin = new THREE.MeshStandardMaterial({ color: 0x6d726b, roughness: 0.75, metalness: 0.1, side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1d1b, roughness: 0.5, metalness: 0.3 }); Object.assign(M, { skin, dark, disc: new THREE.MeshBasicMaterial({ color: 0x20221f, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }) });
    const b = M.body = new THREE.LatheGeometry([[0.001, -0.95], [0.1, -0.94], [0.14, -0.7], [0.15, 0.3], [0.125, 0.75], [0.075, 1.02], [0.001, 1.12]].map(([r, z]) => new THREE.Vector2(r, z)), 14); b.rotateX(Math.PI / 2);
    const tri = (A, t) => { const P = [], n = A.length; for (const s of [1, -1]) for (let i = 1; i < n - 1; i++) for (const q of s > 0 ? [A[0], A[i], A[i + 1]] : [A[0], A[i + 1], A[i]]) P.push(q[0], q[1] + s * t, q[2]); for (let i = 0; i < n; i++) { const a = A[i], c = A[(i + 1) % n]; for (const [q, s] of [[a, 1], [a, -1], [c, 1], [c, 1], [a, -1], [c, -1]]) P.push(q[0], q[1] + s * t, q[2]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
    M.wing = tri([[0, 0, 0.72], [1.15, 0, -0.52], [1.15, 0, -0.82], [0, 0, -0.78]], 0.022); const f = M.fin = tri([[-0.2, 0, -0.45], [0.26, 0, -0.68], [0.26, 0, -0.86], [-0.2, 0, -0.86]], 0.014); f.rotateZ(Math.PI / 2); f.translate(1.15, 0, 0);
    M.eng = new THREE.CylinderGeometry(0.1, 0.12, 0.22, 12); M.eng.rotateX(Math.PI / 2); M.eng.translate(0, 0, -1.02); M.eye = new THREE.SphereGeometry(0.07, 12, 8); M.eye.translate(0, -0.1, 0.86); M.prop = new THREE.BoxGeometry(0.86, 0.05, 0.02); M.ring = new THREE.CircleGeometry(0.43, 24);
  }
  const M = MESH, g = new THREE.Group(), r = new THREE.Group(), add = (geo, m, to = r) => { const o = new THREE.Mesh(geo, m); to.add(o); return o; }; add(M.body, M.skin).castShadow = true; add(M.eng, M.dark); add(M.eye, M.dark);
  const wings = [1, -1].map(s => { const w = new THREE.Group(); w.scale.x = s; add(M.wing, M.skin, w).castShadow = true; add(M.fin, M.skin, w); r.add(w); return w; }), prop = add(M.prop, M.dark), disc = add(M.ring, M.disc); prop.position.z = disc.position.z = -1.15; r.scale.setScalar(1.25); g.add(r); g.userData = { r, wings, prop }; scene.add(g); return g;
}
export function droneLook(p, dt) { // wings folding out, propeller, leaning into a turn
  const u = p.tracer.userData; if (!u.r) return; const k = Math.min(1, Math.max(0, (p.life - 0.12) / 0.45)), e = k * k * (3 - 2 * k); u.wings.forEach((w, i) => { w.scale.x = (i ? -1 : 1) * (0.12 + 0.88 * e); }); u.prop.rotation.z += dt * 47; u.r.rotation.z = -(p.bank || 0) * 0.9;
}
// ---------------- the sound: every drone in the air has its motor (a petrol model aircraft, recorded), higher in a dive and by its speed towards the ear
const LAST = V(); let heard = new Set();
export function droneSound(g, dt) {
  const A = g.audio; if (!A.ready) return; const now = new Set(), cam = g.camera.position, own = g.kd && g.kd.ride && g.kd.p; F.copy(cam).sub(LAST).divideScalar(Math.max(dt, 0.008)); if (F.length() > 120) F.set(0, 0, 0); LAST.copy(cam);
  if (g.running && !g.paused) for (const p of g.ballistics.list) { if (!p.drone || !p.alive) continue; const id = 'kam' + (p.kid || (p.kid = ++g.kamSeq || (g.kamSeq = 1))); now.add(id); if (!A.loops.has(id)) A.loop(id, 'drone', p.pos); const v = p.vel.length(), to = Q.copy(p.pos).sub(cam).normalize(), vr = p === own ? 0 : lim(D.copy(p.vel).sub(F).dot(to), 90);
    A.setLoop(id, (p === own ? 0.75 : 1.7) * Math.min(1, p.life * 3), (0.86 + (v - 46) * 0.006) * 343 / (343 + vr), p.pos); }
  for (const id of heard) if (!now.has(id)) A.stopLoop(id); heard = now;
}
// ---------------- the player's picture
export function stopDrone(g) { if (g.kd && g.kd.P) g.kd.P.misDir = null; g.kd = null; }
export function ridingDrone(g, dt) { // true while the picture belongs to the drone (a moment longer, to see it hit)
  const K = g.kd; if (!K) return false; if (K.P !== g.player || !K.P.alive) { stopDrone(g); return false; }
  if (!K.p.alive) { K.P.misDir = null; if (K.end === HOLD) { K.cam.copy(K.p.pos).addScaledVector(K.dir, -15); K.cam.y = Math.max(K.cam.y + 4, g.world.groundAt(K.cam.x, K.cam.z, 400) + 3); K.at = K.p.pos.clone(); } K.end -= dt; if (K.end <= 0) { g.kd = null; return false; } } return K.ride;
}
export function steerDrone(g, dy, dp) { // a drag or the aim stick (radians)
  const K = g.kd; if (!K || !K.p.alive) return; if (!K.man) { if (Math.abs(dy) + Math.abs(dp) < 2e-3 || K.p.life < 0.8) return; K.man = true; K.to = null; K.yaw = flat(K.p.vel); K.pitch = rise(K.p.vel); }
  const y = flat(K.p.vel), q = rise(K.p.vel); K.yaw = y + lim(wrap(K.yaw + dy - y), OFF); K.pitch = Math.max(-1.45, Math.min(0.9, q + lim(K.pitch + dp - q, OFF)));
}
export function toggleKamCam(g) { CFG.kamCam = CFG.kamCam === 'nose' ? 'back' : 'nose'; save(); g.msg(CFG.kamCam === 'nose' ? 'Kamera di hidung drone' : 'Kamera di belakang drone', 1.6); }
export function droneCamera(g, dt) { // returns whether the picture is the nose camera's
  const K = g.kd, p = K.p, cam = g.camera, nose = CFG.kamCam === 'nose' && p.alive && p.life > 0.5; if (p.tracer) p.tracer.visible = !nose;
  if (p.alive) { K.dir.lerp(F.copy(p.vel).normalize(), 1 - Math.exp(-dt * 7)).normalize(); if (nose) K.cam.copy(p.pos).addScaledVector(K.dir, 1.5); else { K.cam.copy(p.pos).addScaledVector(K.dir, -Math.min(8, 3 + p.life * 5)); K.cam.y += 1.9; K.cam.y = Math.max(K.cam.y, g.world.groundAt(K.cam.x, K.cam.z, K.cam.y) + 0.6); } K.at = (K.at || V()).copy(K.cam).addScaledVector(K.dir, 60); }
  cam.position.copy(K.cam); cam.lookAt(K.at); const fov = nose ? 74 : 62; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); return nose;
}
// ---------------- over the picture
const word = (c, r, t, x, y, px, col, al = 'center') => { c.font = `600 ${px * r}px "Saira Condensed","Barlow Condensed",sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 3 * r; c.strokeStyle = 'rgba(0,0,0,.65)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
export function drawDrone(g, c, W, H, r) {
  const K = g.kd, p = K.p; if (!p.alive) return; const put = d => { const q = F.copy(g.camera.position).addScaledVector(d, 900).project(g.camera); return q.z < 1 ? [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H] : null; }, a = put(Q.copy(p.vel).normalize()), b = put(D.copy(K.P.misDir || K.dir)), s = 17 * r, gold = '#ffd27a';
  for (const k of [0, 1]) { c.lineWidth = (k ? 1.4 : 3) * r; c.strokeStyle = k ? gold : 'rgba(0,0,0,.5)'; if (a) { c.beginPath(); c.arc(a[0], a[1], 5 * r, 0, 7); c.stroke(); } if (b) for (const x of [-1, 1]) for (const y of [-1, 1]) { c.beginPath(); c.moveTo(b[0] + x * s, b[1] + y * s * 0.45); c.lineTo(b[0] + x * s, b[1] + y * s); c.lineTo(b[0] + x * s * 0.45, b[1] + y * s); c.stroke(); } }
  const alt = Math.max(0, p.pos.y - g.world.groundAt(p.pos.x, p.pos.z, p.pos.y)); word(c, r, `${Math.round(p.traveled)} m · ${Math.round(p.vel.length() * 3.6)} km/h · ${Math.round(alt)} m ↑ · ${Math.max(0, KAM_LIFE - p.life).toFixed(0)} s`, W / 2, H * 0.27, 14, gold);
}
// the radar's contacts over the picture: a diamond and the range (not in realistic mode: there they are on the map only)
export function drawContacts(g, c, W, H, r) {
  const P = g.player; if (!P || !g.battery.radars.length || CFG.realistic === 1) return;
  for (const t of g.tanks) { if (!t.alive || t.team === P.team || t.netHidden || !g.battery.radar(t)) continue; const q = F.copy(t.root.position); q.y += 3.6; const d = q.distanceTo(P.root.position); q.project(g.camera); if (q.z > 1 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue; const x = (q.x + 1) / 2 * W, y = (1 - q.y) / 2 * H - 6 * r, s = 6 * r;
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.lineWidth = 3 * r; c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke(); c.lineWidth = 1.5 * r; c.strokeStyle = '#ff6a4a'; c.stroke(); word(c, r, Math.round(d / 10) * 10 + ' m', x, y - 14 * r, 11, '#ffb8a6'); }
}
