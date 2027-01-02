// "Putar animasi isi ulang" in the lobby, the garage and the workshop: the vehicle on show loads its weapons once, just as in battle. Nothing is used up:
// afterwards everything is as it was before
import { startCycle, updateReload, loadElev } from './breech.js';
import { podStep, podCount, podLay } from './podload.js';
import { demoLoad } from './xguns-load.js';
const MAX = 16, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), KEEP = ['loading', 'loaded', 'reloadT', 'fromHull', 'rails', 'mgAmmo', 'podRes', 'deploy', 'rlF'];
// what there is to see: 'pod' | 'rails' | 'gun' | 'extra' | null
export const demoKind = t => !t ? null : t.pod && !t.pod.lent ? 'pod' : t.M.rocket && t.rocketMesh ? 'rails' : t.hbr || t.st || t.bl || t.portFlap && !t.M.mgun ? 'gun' : t.xg && t.xg.length ? 'extra' : t.M.mis && t.rocketMesh ? 'gun' : null;
export function startDemo(t) {
  const k = demoKind(t); if (!k) return false; if (t.demo) stopDemo(t); const d = t.demo = { k, f: 0, w: 0, was: {} }; for (const n of KEEP) d.was[n] = t[n]; if (t.game) t.game.casings = null; // (the battle's ground keeps its own spent cases)
  if (t.xg && t.xg.length) t.xgDemo = 0;
  if (k === 'pod') { d.n = Math.max(0, podCount(t) - 5); d.end = podCount(t); t.mgAmmo = d.n * t.M.rap.use; t.podRes = Math.max(t.podRes || 0, 12); t.pod.on = true; t.pod.hold = 0; }
  else if (k === 'rails') { d.T = clamp(t.M.rocket * 0.5, 4, 12); t.loaded = null; t.rails = 0; }
  else if (k === 'gun') { t.loading = t.M.mis ? 'HEAT' : t.M.howitzer ? 'HE' : t.selAmmo === 'MG' ? 'HE' : t.selAmmo || 'APFSDS'; t.loaded = null; t.fromHull = !!t.st; if (t.bl && t.sp) t.deploy = 1; d.R = t.reloadDuration(); d.T = Math.min(t.st || t.bl ? 24 : MAX, d.R); t.reloadT = d.R; startCycle(t); }
  return true;
}
export function stopDemo(t) {
  const d = t.demo; if (!d) return; t.demo = null; for (const n of KEEP) t[n] = d.was[n]; t.rl = null; if (t.pod) { t.pod.w = t.pod.u = 0; t.pod.on = false; podStep(t, 0); }
  if (d.k === 'gun') { const l = t.loading; t.loading = null; t.loaded = t.loaded || l; t.rlF = 0.999; updateReload(t, 0); t.loading = l; t.loaded = d.was.loaded; }
}
// one picture further; true while something moves. The gun is laid as the crew needs it (w: how far the demo has taken hold of it)
export function demoStep(t, dt) {
  const x = demoLoad(t, dt), d = t && t.demo; if (!d) return x; dt = Math.min(dt, 0.1); const end = d.f >= 1; d.w = clamp(d.w + (end ? -dt : dt) * 1.4, 0, 1);
  if (d.k === 'pod') { if (!end && d.w >= 1) { podStep(t, dt); if (podCount(t) >= d.end) { t.pod.on = false; d.f = 1; } } else if (end) { podStep(t, dt); if (t.pod.w > 0) d.w = 1; } }
  else if (d.k === 'rails') { if (d.w >= 1) d.f = Math.min(1, d.f + dt / d.T); t.rails = Math.floor(d.f * t.M.rocket + 1e-6); if (end) t.rails = d.was.rails; }
  else if (d.k === 'gun') { if (d.w >= 1 && !end) { d.f = Math.min(1, d.f + dt / d.T); t.reloadT = Math.max(1e-3, d.R * (1 - d.f)); } if (t.rl) t.rl.t = d.R * d.f - dt; updateReload(t, dt); }
  else d.f = t.xgDemo >= 0 ? 0 : 1;
  if (d.f >= 1 && d.w <= 0) stopDemo(t); return true;
}
// the lay of turret and gun while it runs, mixed into the garage's own
export function demoLay(t) { const d = t.demo; if (!d || d.k === 'extra' || !d.w) return; const w = d.w * d.w * (3 - 2 * d.w), y = t.M.yaw0 || 0, e = d.k === 'pod' ? podLay(t) ?? 0 : loadElev(t); t.turretYaw = y + (t.turretYaw - y) * (1 - w); if (e !== null) t.gunElev += (Math.max(e, t.depressionAt ? t.depressionAt(t.turretYaw) : -1) - t.gunElev) * w; }
