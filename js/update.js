// Is a newer version of the game out? Asked at the start, every ten minutes while it runs, and when the player comes back to it. Each edition
// compares itself with its own source: the APK and the Google Play version with the version code in the GitHub release, the Windows app with the
// newest note in its release, the web page with the notes now on the server.
import { CHANGES } from './changelog.js';
import { HEADS, readNotes } from './relnotes.js';
export const GH = 'https://github.com/AnasCraft17/Steelfront/releases/download/', API = 'https://api.github.com/repos/AnasCraft17/Steelfront/releases/tags/';
export const SITE = 'https://anascraft17.github.io/Steelfront/';
export const PLAY = 'https://play.google.com/store/apps/details?id=com.k17projectstudio.steelfront', PLAY_LAG = 6 * 3600e3; // (Google needs some hours before it offers a new version)
export const EVERY = 10 * 60e3, GAP = 3 * 60e3, WEB_WAIT = 9.5 * 60e3; // (web: the browser may keep the old files for ten minutes, a reload before that would bring them back)
// which edition this is
export function edition(win) {
  const A = win.Android; if (A && A.versionCode) { let v = 0; try { v = A.versionCode(); } catch (e) { return null; } return { kind: A.isStore && A.isStore() ? 'play' : A.downloadUpdate ? 'apk' : null, mine: v }; }
  const l = win.location || {}; if (l.hostname === 'steelfront.localhost') return { kind: 'win', mine: 0 };
  return { kind: l.protocol === 'https:' ? 'web' : null, mine: 0 };
}
// the newer version, or null: { kind, v: its number (or ''), key: what tells it from others, items(lang): its notes }
export async function findUpdate(ed, get, now = Date.now()) {
  if (!ed || !ed.kind) return null;
  if (ed.kind === 'web') { const t = await get('js/changelog.js?t=' + now, 'text'), id = +(/\bid:\s*(\d+)/.exec(t || '') || [])[1] || 0; return id > CHANGES[0].id ? { kind: 'web', v: '', key: 'n' + id, items: () => [] } : null; }
  const j = await get(API + (ed.kind === 'win' ? 'windows-latest' : 'apk-latest'), 'json'), body = (j && j.body) || ''; if (!body) return ed.kind === 'apk' ? viaWeb(ed, get, now) : null;
  const items = lang => readNotes(body, lang);
  if (ed.kind === 'win') { const l = body.split(/\r?\n/).find(s => s.trim().startsWith(HEADS.id)), title = l ? l.trim().slice(HEADS.id.length).trim() : ''; return title && !CHANGES.some(c => c.title === title) ? { kind: 'win', v: '', key: title, items } : null; }
  const v = +(/versionCode=(\d+)/.exec(body) || [])[1] || 0; if (v <= ed.mine) return null;
  if (ed.kind === 'play' && !(now - Date.parse(j.published_at || '') > PLAY_LAG)) return null;
  return { kind: ed.kind, v: (/versionName=([\w.]+)/.exec(body) || [])[1] || '', key: 'v' + v, items };
}
// GitHub answers only so many questions an hour from one address, and a phone network shares one between many players: then the notes on the web page tell it
async function viaWeb(ed, get, now) { const t = await get(SITE + 'js/changelog.js?t=' + now, 'text'), id = +(/\bid:\s*(\d+)/.exec(typeof t === 'string' ? t : '') || [])[1] || 0; return id > CHANGES[0].id ? { kind: ed.kind, v: '', key: 'n' + id, items: () => [] } : null; }
// asks again and again; on(update) once for every newer version
export function watchUpdate(win, on, get = (u, as) => win.fetch(u, { cache: 'no-store' }).then(r => r.ok ? r[as]() : null)) {
  const ed = edition(win); if (!ed || !ed.kind) return null; let last = -1e15, key = '', busy = false, seen = '', since = 0;
  const ask = async () => { const t = Date.now(); if (busy || t - last < GAP) return; busy = true; last = t; try { const u = await findUpdate(ed, get, t); if (u && u.key !== seen) { seen = u.key; since = t; } if (u && u.key !== key && (ed.kind !== 'web' || t - since >= WEB_WAIT)) { key = u.key; on(u); } } catch (e) { /* no network: later */ } busy = false; };
  ask(); win.setInterval(ask, EVERY); win.addEventListener('online', ask); win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) ask(); }); return ask;
}
