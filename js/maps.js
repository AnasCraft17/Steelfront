// Which map is loaded. The ground, roads and buildings are worked out once while the game starts, so another map means
// starting the game's page again: go() notes what was about to begin (a mode, a room to open or to join) and take()
// hands it back once the new map is up.
export const MAPS = [
  { id: 'lembah', name: 'Lembah sungai', desc: '3,2 km: tiga kota, tiga desa, gurun, hutan dan pegunungan' },
  { id: 'kota', name: 'Kota mati', desc: 'Kota panel yang ditinggalkan: blok flat rapat, halaman dalam, pabrik, sungai berkelok dan empat penyeberangan' },
  { id: 'danau', name: 'Danau pinus', desc: 'Alam liar: danau besar, hutan pinus lebat, ladang gandum, jalan tanah, desa, peternakan tua, dan pegunungan bersalju' },
];
const KEY = 'steelfront.map', GO = 'steelfront.go';
const known = id => MAPS.some(m => m.id === id) ? id : MAPS[0].id;
const read = () => { try { return globalThis.__sfMap || localStorage.getItem(KEY); } catch (e) { return null; } };
export const MAP_ID = known(read());
export const ownMap = mode => mode === 'campaign' || mode === 'training' ? 'lembah' : null; // modes laid out for one map
export const hasMap = id => MAPS.some(m => m.id === id);
let want = MAP_ID;
export const wanted = () => want;
export function choose(id) { want = known(id); try { localStorage.setItem(KEY, want); } catch (e) { /* private mode: for this session only */ } }
export function go(id, what) {
  const keep = want; try { sessionStorage.setItem(GO, JSON.stringify({ ...what, map: id, keep })); localStorage.setItem(KEY, id); } catch (e) { return false; }
  location.reload(); return true;
}
export function pending() { try { return JSON.parse(sessionStorage.getItem(GO) || 'null'); } catch (e) { return null; } }
export function take() { const g = pending(); try { sessionStorage.removeItem(GO); } catch (e) { /* ignore */ } if (g && g.map !== MAP_ID) return null; return g; }
