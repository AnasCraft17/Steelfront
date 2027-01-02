// What the game keeps in memory. A phone with 3 GB closes an app that holds much more than half a gigabyte, so:
//  * arrays that are the same byte for byte (a tank's 32 road wheels) are kept once (share);
//  * what is only drawn goes to the graphics card and its copy in the script's memory is dropped (upload); if the phone
//    takes the graphics card away (another app needs it) the arrays are worked out again (lost);
//  * a battle takes a random part of the AI's vehicle types, another one every time (roster), and the models it does not
//    need are let go (forget).
import * as THREE from 'three';

// ---- equal arrays of a model's parts become one
export function share(parts) {
  const by = new Map(); let saved = 0;
  for (const k in parts) for (const { geo } of parts[k].geos) for (const a of [...Object.values(geo.attributes), geo.index]) {
    const A = a && a.isBufferAttribute && a.array; if (!A || A.length < 90 || A.byteLength & 3 || A.byteOffset & 3) continue;
    const U = new Uint32Array(A.buffer, A.byteOffset, A.byteLength >> 2), n = U.length; let h = n; for (let i = 0, s = Math.max(1, n >> 9); i < n; i += s) h = Math.imul(h ^ U[i], 16777619) ^ (h >>> 13);
    const key = A.constructor.name + h, l = by.get(key); if (!l) { by.set(key, [[A, U]]); continue; }
    let same = null; for (const [B, W] of l) { if (B === A) { same = B; break; } if (W.length !== n) continue; let i = 0; while (i < n && W[i] === U[i]) i++; if (i === n) { same = B; break; } }
    if (!same) l.push([A, U]); else if (same !== A) { a.array = same; saved += A.byteLength; }
  }
  return saved;
}

// ---- drawn only: the script's copy goes once the graphics card has it
const GONE = new Set(); // weak references: the geometry itself holds how its arrays are made again (geo._make), so both go together
export function upload(geo, make) {
  if (typeof window === 'undefined') return geo; // (the tests in Node look at the arrays)
  if (!geo.boundingBox) geo.computeBoundingBox(); if (!geo.boundingSphere) geo.computeBoundingSphere(); // (asked for later on, when the corners are gone)
  for (const a of [...Object.values(geo.attributes), geo.index]) if (a && a.isBufferAttribute && !a._thin) slim(geo, a);
  geo._make = make; GONE.add(new WeakRef(geo)); if (GONE.size % 256 === 0) for (const e of GONE) if (!e.deref()) GONE.delete(e);
  return geo;
}
// A dropped array comes back by itself the moment somebody asks for it: three.js does when the card no longer has it (the geometry was disposed of by
// one user while another still shows it, or the card was taken away). Without this the vehicle would be drawn from nothing: it vanishes, and only its
// glass, numbers and crew stay in the picture
export const heals = { n: 0 };
function slim(geo, a) {
  let arr = a.array; const none = new arr.constructor(0); a._thin = true; a._gone = false;
  Object.defineProperty(a, 'array', { configurable: true, enumerable: true, get() { if (a._gone) heal(geo); return arr; }, set(v) { arr = v; a._gone = false; } });
  a.onUpload(() => { arr = none; a._gone = true; });
}
function heal(geo) {
  if (geo._healing) return false; geo._healing = true;
  try { const q = geo._make(); if (!q) return false; for (const k in geo.attributes) { const a = geo.attributes[k]; if (a._gone) a.array = q.attributes[k].array; } const I = geo.index; if (I && I._gone) I.array = q.index.array; heals.n++; return true; } finally { geo._healing = false; }
}
export const thin = geo => Object.values(geo.attributes).some(a => a._gone && a.count > 0) || !!(geo.index && geo.index._gone);
// the graphics card was taken away: every dropped array is made again, to be sent anew with the next picture (one that fails does not keep the others away)
export function lost() {
  let n = 0; for (const e of GONE) { const g = e.deref(); if (!g) { GONE.delete(e); continue; } if (!thin(g)) continue; try { if (heal(g)) n++; } catch (err) { console.warn('diet', err); } }
  return n;
}

// ---- a geometry that was let go (dispose) while something still shows it is sent to the card again by three.js, but once per picture: it notes the
// number of the picture, and the shadows are drawn under the number of the next one. Let go right after a picture with fresh shadows, a body counted
// as sent already, was drawn without its corners and stayed so for good: invisible, with its glass, numbers and shadow (which has a list of its
// own) still there. So the next picture after a dispose gets a number nobody has noted
export function keepDrawn(r) {
  let gone = false; const P = THREE.BufferGeometry.prototype, d = P.dispose, R = r.render; P.dispose = function () { gone = true; return d.call(this); };
  r.render = function (...a) { if (gone) { gone = false; this.info.render.frame++; } return R.apply(this, a); };
}

// ---- the AI's vehicles in one battle
export function roster(ids, n, rnd = Math.random) { const l = ids.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.slice(0, n); }

// ---- textures and buffers of something that is not drawn for a while leave the graphics card; three.js sends them again when it is
export function rest(root) {
  const T = new Set(); root.traverse(o => { if (o.geometry && !thin(o.geometry)) o.geometry.dispose(); for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture && k !== 'envMap' && (t.image || t.source && t.source.data)) T.add(t); } });
  for (const t of T) t.dispose(); return T.size;
}
