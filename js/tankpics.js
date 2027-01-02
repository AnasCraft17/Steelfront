// The vehicles' pictures in the tech tree, the garage and wherever another vehicle is chosen. They are there at once: the game brings one of
// every vehicle as it comes (assets/ui/tanks, made by tools/tank_pics.mjs). A picture in the player's own paint or of a changed design is
// drawn by the phone once, one at a time, takes the other's place, and is kept on the phone for the next time.
import { S as CFG } from './config.js';
import { CHANGES } from './changelog.js';
import { liveryOf } from './livery.js';
import { sanitizeBP, newBlueprint, bpSlot } from './builder.js';
const DB = 'steelfront-pics', VER = CHANGES[0].id, file = id => `assets/ui/tanks/${id}.webp`, tiny = (id, grey) => `assets/ui/tt/${id}${grey ? '-l' : ''}.webp`; // (tiny: for the tech tree, tools/tank_thumbs.mjs)
const livKey = id => { const q = CFG.paint && CFG.paint.liv && CFG.paint.liv[id]; return q && liveryOf(id, CFG.paint).join() !== liveryOf(id).join() ? q.join() : ''; };
const paintKey = () => JSON.stringify([CFG.camo, !CFG.paint || CFG.paint.pattern === 'none' ? (CFG.paint && CFG.paint.lum || 1) === 1 ? 0 : CFG.paint.lum : { ...CFG.paint, liv: 0 }]);
const img = (src, e, late) => { const o = e.firstElementChild; if (o && o.tagName === 'IMG' && o.getAttribute('src') === src) return; const i = new Image(); i.decoding = late ? 'async' : 'sync'; i.alt = ''; i.onerror = () => i.remove(); i.src = src; e.replaceChildren(i); };

// is it on the screen now (and inside the list it scrolls in)?
export const seen = e => { const r = e.getBoundingClientRect(), p = e.closest('#techMap, #pick10B, #garagePanel'), q = p ? p.getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight }; return r.width > 0 && r.right > q.left && r.bottom > q.top && r.left < q.right && r.top < q.bottom; };

export class TankPics {
  constructor(g) { this.g = g; this.own = new Map(); this.keep = []; this.db = null; } // own: vehicle -> { key, ver, url } drawn on this phone
  // while the main menu stands: the brought pictures into the browser's memory, the ones drawn earlier out of the phone's store
  load(ids) {
    for (const id of ids) if (id !== 'own') { const i = new Image(); i.src = file(id); this.keep.push(i); }
    try {
      const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('p');
      q.onsuccess = () => { this.db = q.result; const c = this.db.transaction('p').objectStore('p').openCursor(); c.onsuccess = () => { const r = c.result; if (!r) return; const o = r.value; if (o && o.blob && !this.own.has(r.key)) this.own.set(r.key, { key: o.key, ver: o.ver, url: URL.createObjectURL(o.blob) }); r.continue(); }; };
      q.onerror = () => {};
    } catch (e) { /* (no store: drawn again after every start) */ }
  }
  key(v) { const c = v.bp && v.bp.hull && v.bp.hull.cab; return JSON.stringify(v.bp) + paintKey() + (c ? livKey(c) : ''); }
  // as it comes, in the plain paint: the brought picture is the right one
  stock(v) {
    const c = v.bp && v.bp.hull && v.bp.hull.cab || v.id; if (livKey(c)) return false; if (v.id === 'own' || CFG.camo !== 'desert' || (CFG.paint && (CFG.paint.pattern !== 'none' || (CFG.paint.lum || 1) !== 1))) return false; if (!v.bp || (v.bp !== CFG.bp && v.bp !== CFG[bpSlot(v.id)])) return true;
    return JSON.stringify(sanitizeBP(v.bp)) === JSON.stringify(sanitizeBP(newBlueprint(v.id)));
  }
  // the best picture there is, into e; true: it is the right one
  small(id, e, grey) { img(tiny(id, grey), e, true); }
  put(v, e, small) {
    const file = small ? tiny : id => `assets/ui/tanks/${id}.webp`, img1 = (s, e) => img(s, e, small); if (!e) return true; if (this.stock(v)) { img1(file(v.id), e); return true; }
    const o = this.own.get(v.id), k = this.key(v); if (o && o.key === k) { img1(o.url, e); return o.ver === VER; }
    if (v.id !== 'own') img1(file(v.id), e); return false;
  }
  // drawn now, shown in e, and kept
  draw(v, e, done) {
    const cv = this.g.tankPic(v), k = this.key(v); if (e) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); e.replaceChildren(c); }
    cv.toBlob(b => { if (!b) return; const old = this.own.get(v.id); this.own.set(v.id, { key: k, ver: VER, url: URL.createObjectURL(b) }); if (done) done(v.id); if (old) setTimeout(() => URL.revokeObjectURL(old.url), 5000);
      const C = this.g._pics; if (C && C.get(v.id) && C.get(v.id).cv === cv) C.delete(v.id); try { if (this.db) this.db.transaction('p', 'readwrite').objectStore('p').put({ key: k, ver: VER, blob: b }, v.id); } catch (x) { /* full */ } }, 'image/webp', 0.9);
  }
  // a whole page of them: [[vehicle, element]]; alive(): the page is still open; then(id): one has been drawn anew. What is on the screen comes first
  // busy(): not now, the player is moving the page
  fill(L, alive, then, busy, small) {
    const late = L.filter(q => !this.put(...q, small));
    const next = () => { if (!late.length || !alive()) return; if (busy && busy()) { setTimeout(next, 300); return; } const i = late.findIndex(q => seen(q[1])); if (i < 0) { setTimeout(next, 400); return; } /* (only what is looked at: each one is a whole vehicle to build) */ const [v, e] = late.splice(i, 1)[0]; try { this.draw(v, e, then); } catch (x) { console.warn('picture of ' + v.id, x); } setTimeout(next, 120); };
    if (late.length) setTimeout(next, 250);
  }
}
