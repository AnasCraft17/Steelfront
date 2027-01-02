// The classes of vehicles, and the tabs over every list of them (garage, workshop, changing tanks in a battle): one class is shown at a time.
export const CLASSES = { modern: 'Tank modern', old: 'Tank lama', art: 'Artileri' };
const ART = new Set(['arty', 'g6', 'bereg', 'beregcp', 'beregmob', 'archer', 'bohdana', 'malva', 'koalksh', 'koalkamaz', 'type99', 'koksan', 'malka', 'scud', 'm107', 'karl', 'katyusha', 'bm8', 'bm31', 'grille17', 'grilleh', 'lefh39h', 'sm149', 'dkm44']); // guns, rockets and missiles that fight from far behind
const MODERN = new Set(['m1', 'sov', 'mbt', 'wheel8', 'arty', 'type99', 'koksan', 'malka', 't72', 'leo2', 'leo2ri', 'g6', 'wiesel', 'sanca', 'kalajengking', 'anoa', 'vab', 'm1025', 'strela10', 'harimau', 'scud', 'bereg', 'beregcp', 'beregmob', 'archer', 'bohdana', 'malva', 'koalksh', 'koalkamaz', 'tekzpu2', 'tek106', 'tek106b', 'tekzuf', 'tekzur', 'tekdshk', 'tekzpu1', 'tekub32']); // still in service, or of that kind; the rest: Second World War to the sixties
export const eraOf = base => MODERN.has(base) ? 'modern' : 'old'; // what it meets in a battle
export const classOf = base => ART.has(base) ? 'art' : eraOf(base); // the tab it stands under
// a workshop design belongs to the class of the hull it stands on, whatever turret or gun it carries
const HULLS = { m1: 'm1', t72: 't72', leo2: 'leo2', kv: 'kv2', t34: 't34', o279: 'o279', t62: 't62' };
const baseOf = bp => bp && bp.hull && HULLS[bp.hull.cab] || (bp ? bp.base : 'm1');
export const classOfBp = bp => classOf(baseOf(bp)), eraOfBp = bp => eraOf(baseOf(bp));
export const foesOf = (era, ids) => ids.filter(id => eraOf(id) === era); // the types the AI may drive in a battle of that era (an artillery piece fights with and against the tanks of its time)
// els: the list's buttons, each with data-cls; sel: the chosen vehicle, whose class is shown first (and again when another one is chosen)
export function classTabs(list, els, sel, cls, onTab) {
  let T = list.previousElementSibling; if (!T || !T.classList.contains('clsTabs')) { T = document.createElement('div'); T.className = 'clsTabs'; list.before(T); }
  if (T._sel !== sel || !CLASSES[T._cls]) { T._sel = sel; T._cls = cls; } T.style.display = '';
  const draw = () => {
    T.replaceChildren(...Object.entries(CLASSES).map(([k, n]) => { const b = document.createElement('button'); b.className = 'chip' + (k === T._cls ? ' on' : ''); b.dataset.cls = k; b.textContent = n; b.onclick = () => { if (k === T._cls) return; T._cls = k; draw(); list.scrollLeft = 0; onTab && onTab(); }; return b; }));
    list.replaceChildren(...els.filter(e => e.dataset.cls === T._cls));
  }; draw();
}
export const noTabs = list => { const T = list.previousElementSibling; if (T && T.classList.contains('clsTabs')) T.style.display = 'none'; };
