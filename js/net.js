// Co-op multiplayer.
// Transports: Android LAN (window.AndroidNet: TCP + UDP discovery, same Wi-Fi/hotspot) or a WebSocket relay
// (tools/coop-relay.mjs) for browsers. Both deliver (kind, peer, text) events: open/join/leave/msg/error/found.
//
// Authority ("favour the victim"): every player simulates and damages their own tank locally. The host owns the
// AI tanks, waves and all world destruction. A client's shells are cosmetic on the client and real on the host;
// hits from the host's shells on a client's tank are forwarded to that client and resolved there.
import { isLight, setLight } from './lightmode.js';
import { burn, openLid } from './vents.js';
import { applyGun } from './gunwreck.js';
import { packGroups, readGroups } from './dmgtag.js';
import { podShot } from './podload.js';
import { UP, DOWN } from './emplace.js';
import { away2, baseKind } from './gun2.js';
import { awayX, xgType } from './xguns.js';
import { packReco, readReco } from './recovery.js';
import { COOL } from './support.js';
import { gone } from './kamikaze.js';
import { downDrone } from './flak.js';
import { MAP_ID, hasMap, go as goMap } from './maps.js';
import * as THREE from 'three';
import { AMMO, BOOMS, warhead } from './tank.js';
import { ammoOf } from './shells.js';
import { isLorry } from './builder.js';
import { stepLift } from './liftwheels.js';
import { packMis, readMis } from './misview.js';
import { S as CFG } from './config.js';
import { CHANGES } from './changelog.js';
import { SERVER } from './netcfg.js';
export const VER = CHANGES[0].id; // game version for co-op: players on different builds see each other's tanks wrongly (e.g. no paint / bushes)

const SNAP_HZ = 15, NET_HZ = 10; // over the internet: less data, and the free server lasts longer
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- transports
// another player's vehicle on fire: where, by which of its parts are out (the source itself is not sent)
const burnSrc = (t, cat) => { const q = t.netParts || []; return cat ? 'hullAmmo' : q[1] ? 'engine' : q[5] ? 'fuelL' : 'engine'; };
function netBurn(g, t) { const on = t.netFire && t.alive; if (on && !t._nfx) { t._nfx = burn(t, burnSrc(t), 999, 1.4); } else if (!on && t._nfx) { t._nfx.ttl = 0; t._nfx = null; } }
export class AndroidLan {
  static available() { try { return !!(window.AndroidNet && window.AndroidNet.available()); } catch (e) { return false; } }
  constructor() { this.on = () => {}; window.__netCb = (k, p, d) => this.on(k, p, d); }
  host(name, max = 4, mode = 'coop') { window.AndroidNet.host(name || 'Host', max, mode); }
  join(ip) { window.AndroidNet.join(ip); }
  discover(ms = 4000) { window.AndroidNet.discover(ms); }
  ip() { try { return window.AndroidNet.ip(); } catch (e) { return ''; } }
  send(peer, text) { window.AndroidNet.send(peer, text); }
  close() { try { window.AndroidNet.close(); } catch (e) { /* ignore */ } }
}
export class WsRelay {
  constructor() { this.on = () => {}; this.ws = null; }
  _open(url, name = 'relay ' + url) {
    const ws = this.ws = new WebSocket(url);
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } this.on(m.k, m.p, m.d); };
    ws.onclose = () => { if (this.ws === ws) this.on('leave', 0, 'relay'); };
    ws.onerror = () => this.on('error', 0, 'Tidak bisa terhubung ke ' + name);
  }
  url(addr, room, role, max) { const a = addr.includes('://') ? addr : 'ws://' + addr + (addr.includes(':') ? '' : ':47800'); return `${a}/?room=${encodeURIComponent(room || 'steelfront')}&role=${role}${max ? '&max=' + max : ''}`; }
  host(addr, room, max = 4) { this.role = 'host'; this._open(this.url(addr, room, 'host', max)); }
  join(addr, room) { this.role = 'client'; this._open(this.url(addr, room, 'client')); }
  send(peer, text) { if (!this.ws || this.ws.readyState !== 1) return; this.ws.send(this.role === 'host' ? JSON.stringify({ to: peer, d: text }) : text); }
  close() { const ws = this.ws; this.ws = null; try { ws && ws.close(); } catch (e) { /* ignore */ } }
}

// The internet server (server/src/worker.js): the same relay with a list of open rooms; it picks the room's code.
// The game asks it to be 'ping'-ed: a connection that stays silent is closed instead of freezing the battle.
export class Online extends WsRelay {
  static get server() { let s = SERVER; try { s = localStorage.getItem('steelfront.server') || s; } catch (e) { /* ignore */ } return s; }
  static base(ws) { const s = Online.server, local = /^(localhost|127\.|192\.168\.)/.test(s); return (ws ? 'ws' : 'http') + (local ? '' : 's') + '://' + s; }
  static async rooms() {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
    try { const r = await fetch(Online.base() + '/rooms', { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }
  constructor() { super(); this.online = true; }
  host(o) { this.role = 'host'; this._live(new URLSearchParams({ role: 'host', max: o.max, kind: o.kind, map: MAP_ID, name: CFG.profile.name, ver: VER, pub: o.pub ? 1 : 0 })); }
  join(code) { this.role = 'client'; this._live(new URLSearchParams({ role: 'client', room: code })); }
  _live(q) {
    this._open(Online.base(true) + '/ws?' + q, 'server online');
    const ws = this.ws, got = ws.onmessage; let last = performance.now(), tick = last;
    ws.onmessage = e => { last = performance.now(); if (e.data !== 'pong') got(e); };
    const iv = setInterval(() => {
      if (this.ws !== ws) return clearInterval(iv);
      const now = performance.now(); if (now - tick > 25000) last = now; tick = now; // (the phone slept: give the line a chance)
      if (now - last > 35000) { clearInterval(iv); this.close(); this.on('leave', 0, 'relay'); return; }
      if (ws.readyState === 1) ws.send('ping');
    }, 12000);
  }
}

// ---------------------------------------------------------------- co-op session
export class Coop {
  constructor(game) {
    this.g = game; this.role = null; this.t = null;
    this.peers = new Map();      // host: peerId -> { tank, name, hello }
    this.byId = new Map();       // client: host tank id -> local puppet
    this.events = []; this.log = []; this.sendT = 0; this.status = () => {};
    this.kind = 'coop'; this.max = 4; this.myTeam = 0; // kind: 'coop' (vs AI waves) or 'pvp' (two teams)
  }
  get pvp() { return this.kind === 'pvp'; }
  get host() { return this.role === 'host'; }
  get client() { return this.role === 'client'; }
  get active() { return !!this.role; }

  // ------------- session control
  startHost(transport, ...args) {
    this.stop(); this.lastErr = null; this.role = 'host'; this.t = transport; transport.on = (k, p, d) => this.onNet(k, p, d);
    this.hookWorld(); transport.host(...args);
  }
  startClient(transport, ...args) {
    this.stop(); this.lastErr = null; this.role = 'client'; this.t = transport; transport.on = (k, p, d) => this.onNet(k, p, d);
    this.joinArgs = args; transport.join(...args); this.status('Menghubungkan…');
  }
  stop() {
    if (this.t) { try { this.t.send(-1, JSON.stringify({ t: 'bye' })); } catch (e) { /* ignore */ } this.t.close(); }
    this.unhookWorld();
    this.t = null; this.role = null; this.peers.clear(); this.byId.clear(); this.events = []; this.log = []; this.myId = null; this.myTeam = 0; this.score = null; this.sig = null; this.code = null; if (this.g.light && !this.g.running) setLight(this.g, false); // (did not get into the room)
  }
  hello(lt) { this.send(0, { t: 'hello', lt: lt ? 1 : undefined, name: CFG.profile.name, camo: CFG.camo, model: CFG.tankModel, upg: CFG.upg, load: CFG.load, bp: (CFG.useBp && CFG.bp) || undefined, ver: VER, map: MAP_ID, paint: CFG.paint, bush: { a: CFG.bushes || [], b: CFG.bushesB || [], c: CFG.bushesC || [] } }); }
  send(peer, obj) { if (this.t) this.t.send(peer, JSON.stringify(obj)); }

  onNet(kind, peer, text) {
    const g = this.g;
    if (kind === 'error') { this.lastErr = text; this.status('Galat: ' + text); g.msg && g.msg('Jaringan: ' + text, 3); return; }
    if (kind === 'found') { this.onFound && this.onFound(text); return; }
    if (kind === 'discoverDone') { this.onDiscoverDone && this.onDiscoverDone(); return; }
    if (this.host) {
      if (kind === 'open') { if (this.t.online) this.code = text; this.status('Room dibuka' + (text ? ' · ' + text : '') + ' — menunggu pemain'); this.onHostOpen && this.onHostOpen(text); }
      else if (kind === 'join') { this.peers.set(peer, { tank: null, name: 'Pemain ' + peer }); }
      else if (kind === 'leave') { if (peer === 0 && text === 'relay') { for (const p of [...this.peers.keys()]) this.dropPeer(p); this.code = null; if (!this.lastErr) g.msg('Terputus dari server. Pemain lain tidak bisa bergabung lagi.', 6); } else this.dropPeer(peer); }
      else if (kind === 'msg') { let m; try { m = JSON.parse(text); } catch (e) { return; } try { this.hostMsg(peer, m); } catch (e) { console.warn('net', e); } } // (a stranger's broken message must not stop the battle)
    } else if (this.client) {
      if (kind === 'open') { this.status('Terhubung, bergabung…'); this.hello(); } // bp: the workshop design 
      else if (kind === 'leave') { this.status(this.lastErr ? 'Galat: ' + this.lastErr : 'Terputus dari host'); const was = g.running && g.mode === 'coopc'; this.stop(); if (was) { g.msg('Host keluar — sesi co-op berakhir', 4); setTimeout(() => g.endGame(), 2500); } }
      else if (kind === 'msg') { let m; try { m = JSON.parse(text); } catch (e) { return; } this.clientMsg(m); }
    }
  }

  // ================================================================ HOST
  hostMsg(peer, m) {
    const g = this.g, P = this.peers.get(peer) || { tank: null }; this.peers.set(peer, P);
    switch (m.t) {
      case 'hello': {
        P.name = String(m.name || 'Pemain').slice(0, 20); P.hello = m;
        if (m.ver !== VER) g.msg(`⚠ ${P.name} memakai versi game ${m.ver ? 'berbeda' : 'lama'} — perbarui kedua HP ke versi terbaru agar kamuflase & bush saling terlihat`, 7);
        if (!g.running || (g.mode !== 'coop' && g.mode !== 'pvp' && g.mode !== 'sbox')) { this.send(peer, { t: 'deny', why: 'Host belum memulai sesi' }); return; }
        if ((m.map || 'lembah') !== MAP_ID) { this.send(peer, { t: 'map', map: MAP_ID }); return; } // it loads our map first and then comes back
        const inGame = [...this.peers.values()].filter(q => q.tank).length + 1;
        if (inGame >= this.max) { this.send(peer, { t: 'deny', why: `Room penuh (${this.max} pemain)` }); return; }
        if (g.light && !isLight(m.bp)) { this.send(peer, m.ver >= 242 && !m.lt ? { t: 'light' } : { t: 'deny', why: 'Room ini khusus kendaraan lapis baja ringan. Perbarui game ke versi terbaru.' }); return; } // he picks a light one and asks again
        let sp, yaw;
        const arty = isLorry(m.bp); let lives;
        if (g.b10) { // 10 vs 10: takes over the place of an AI crew
          const s = g.b10.join(peer, P.name); if (!s) { this.send(peer, { t: 'deny', why: 'Kesempatan Anda di pertempuran ini sudah habis' }); return; }
          P.team = s.team; lives = s.lives; sp = g.teamBase(P.team, 0, arty); yaw = sp.yaw;
        } else if (this.pvp) { // join the smaller team, spawn at its base
          const n = [0, 0]; for (const t of g.tanks) if (t.isPlayer || t.remote) n[t.team]++;
          P.team = n[1] < n[0] ? 1 : 0; const b = g.teamBase(P.team, n[P.team], arty); sp = b; yaw = b.yaw;
        } else {
          P.team = 0; const base = g.player ? g.player.pos : new THREE.Vector3(60, 0, 40);
          sp = g.findLand(base.x + 14 * Math.cos(peer), base.z + 14 * Math.sin(peer)); yaw = g.player ? g.player.yaw : 0;
        }
        this.spawnPuppet(peer, sp.x, sp.z, yaw);
        this.send(peer, { t: 'welcome', ver: VER, you: P.tank.id, kind: this.kind, team: P.team, x: sp.x, z: sp.z, yaw, hour: g.hour, weather: g.weather, diff: g.diff, wave: g.wave, log: this.log, light: g.light ? 1 : undefined, b10: lives ? { lives } : undefined });
        this.sendRoster(); g.msg(P.name + ' bergabung', 3);
        break;
      }
      case 'st': { const t = P.tank; if (!t || !Array.isArray(m.k) || !m.k.slice(0, 12).every(Number.isFinite)) break; this.applyPose(t, m.k, true);
        if (!(m.k[11] & 1) && t.alive) { if (m.kb) t.lastHitBy = g.tanks.find(o => o.id === m.kb) || t.lastHitBy; this.puppetDie(t, m.k[11] & 4, true, m.why); }
        break; }
      case 'fire': { const t = P.tank; if (!t || ![...m.p, ...m.v].every(Number.isFinite)) return; const pos = new THREE.Vector3(m.p[0], m.p[1], m.p[2]), vel = new THREE.Vector3(m.v[0], m.v[1], m.v[2]);
        if (m.type === 'SMK') { if (t.alive) g.smokes.salvo(t, pos, vel); break; }
        if (m.type === 'KAM') { if (!t.alive || !t.post || t.post.kamCd > 1.5 || pos.distanceTo(t.root.position) > 15) break; gone(g, t, pos, vel.clone().normalize(), false); g.ballistics.spawn(t, 'KAM', pos, vel); break; }
        g.ballistics.spawn(t, m.type, pos, vel, m.tr !== 0, typeof m.s === 'string' ? m.s.slice(0, 16) : '');
        if (m.type === 'RKT') t.lnAway(pos, vel.clone().normalize()); else if (xgType(m.type)) awayX(t, xgType(m.type).i, pos, vel.clone().normalize()); else if (baseKind(m.type)) away2(t, pos, vel.clone().normalize()); else if (t.M.rocket && m.type !== 'MG') t.rocketAway(pos, vel.clone().normalize()); else if (m.type !== 'MG') { g.fx.muzzle(pos, vel.clone().normalize(), true); g.audio.cannon(pos, false, !!t.M.howitzer); if (t.recoilImpulse) t.recoilImpulse(); } else if (m.s === 'can') { g.fx.muzzle(pos, vel.clone().normalize(), true); g.audio.cannon(pos, false, false); if (t.recoilImpulse) t.recoilImpulse(); } else if (m.tr) g.audio.mg(pos, false);
        break; }
      case 'w': this.hostWorldReq(m); break;
      case 'sup': this.hostSup(peer, P, m); break;
      case 'ram': { // a player drove into a tank: ours or an AI's here, or passed on to the player who has it
        const tk = g.tanks.find(o => o.id === m.id); if (P.tank && tk && tk.alive && tk !== P.tank) g.ramTake(tk, P.tank, new THREE.Vector3(...m.p), Math.min(170, +m.d || 0)); break; }
      case 'respawn': { if (g.light && !isLight(m.bp)) { m.bp = P.hello && P.hello.bp; m.model = 'c'; } if (g.b10) { const s = g.b10.peerSlot(peer); if (!s || s.lives <= 0) break; } if (P.tank) this.removeTank(P.tank); if (P.hello) { if (m.model) { P.hello.model = m.model; P.hello.bp = m.bp || undefined; } else if (m.bp) P.hello.bp = m.bp; } /* a player may come back with an edited design */ this.spawnPuppet(peer, m.x, m.z, m.yaw); /* client picked its spawn (team base in PvP) */ this.send(peer, { t: 'you', id: P.tank.id }); this.sendRoster(); break; }
      case 'bye': this.dropPeer(peer); break;
    }
  }
  spawnPuppet(peer, x, z, yaw) {
    const g = this.g, P = this.peers.get(peer), h = P.hello || {};
    const own = h.bp; // the player's own design, rebuilt here from its blueprint
    const t = g.spawnTank({ team: P.team || 0, x, z, yaw, camo: h.camo || 'nato', model: own ? 'c' : h.model === 'c' ? 'b' : h.model, bp: own ? h.bp : undefined, upg: h.upg, load: h.load, name: P.name, paint: h.paint || undefined, bushSet: h.bush || undefined });
    t.puppet = true; t.remote = peer; t.manual = true; t.engineOn = true; P.tank = t; if (g.b10) g.b10.bind(peer, t);
    t.net = { x, y: t.y, z, yaw, pitch: 0, roll: 0, ty: 0, ge: 0, at: performance.now() };
    return t;
  }
  removeTank(t) { const g = this.g; const i = g.tanks.indexOf(t); if (i >= 0) g.tanks.splice(i, 1); t.dispose(); for (const id of ['eng' + t.id, 'trk' + t.id]) g.audio.stopLoop(id); }
  dropPeer(peer) {
    const P = this.peers.get(peer); if (!P) return; this.peers.delete(peer);
    const s10 = this.g.b10 && this.g.b10.peerSlot(peer);
    if (P.tank) { this.removeTank(P.tank); this.sendRoster(); }
    if (s10) this.g.b10.leave(peer);
    this.g.msg((P.name || 'Pemain') + ' keluar', 3);
  }
  sendRoster() {
    const l = this.g.tanks.map(t => [t.id, t.team, t.camo || 'nato', t.name || '', t.modelId || 'a', t.netBp || 0, t.paint || 0, t.bushList || 0]); // designs, paint and bushes travel with the roster
    for (const [peer, P] of this.peers) if (P.tank) this.send(peer, { t: 'roster', you: P.tank.id, l });
  }
  // a client's tank drove into something: the host decides
  hostWorldReq(m) {
    const W = this.g.world, d = m.d ? new THREE.Vector3(m.d[0], 0, m.d[1]) : null;
    if (m.op === 'b') { const b = W.blocks[m.i]; if (b && b.alive) W.damageBlock(b, m.dmg || 1e6, d); W.flush(); }
    else if (m.op === 't') { const t = W.trees[m.i]; if (t && t.alive) W.fellTree(t, d || new THREE.Vector3(1, 0, 0)); }
    else if (m.op === 'f') { const f = W.fences[m.i]; if (f && f.alive) W.breakFence(f, d || new THREE.Vector3(1, 0, 0)); }
    else if (m.op === 'v') { const o = W.cars[m.i]; if (o && o.alive) W.blowCar(o, !!m.c); }
  }
  // host world: record every structural change so clients (and late joiners) replay it
  hookWorld() {
    const W = this.g.world; if (W._netHooked) return; W._netHooked = true;
    const wrap = (name, ev) => { const f = W[name]; W['_orig_' + name] = f; W[name] = function (...a) { const r = f.apply(this, a); if (W._netHooked && W._netRec) { const e = ev(...a); if (e) W._netRec(e); } return r; }; };
    W._netRec = e => { this.events.push(e); if (this.log.length < 6000) this.log.push(e); };
    const dd = d => d ? [r2(d.x), r2(d.z)] : [0, 0];
    wrap('removeBlock', (b, dir, burst) => ['b', b.id, ...dd(dir), burst ? 1 : 0]);
    wrap('collapse', b => ['c', b.id]);
    wrap('fellTree', (t, dir) => ['t', W.trees.indexOf(t), ...dd(dir)]);
    wrap('breakFence', (f, dir) => ['f', W.fences.indexOf(f), ...dd(dir)]);
    wrap('blastRubble', (p, r) => ['r', r2(p.x), r2(p.z), r2(p.y), r2(r)]);
    wrap('blowCar', (o, crushed) => ['v', W.cars.indexOf(o), crushed ? 1 : 0]);
    // removeBlock/fellTree... are only recorded when they actually change state
    for (const n of ['removeBlock', 'collapse']) { const f = W[n]; W[n] = function (b, ...a) { if (!b.alive) return; return f.call(this, b, ...a); }; }
    for (const n of ['fellTree', 'breakFence', 'blowCar']) { const f = W[n]; W[n] = function (o, ...a) { if (!o.alive) return; return f.call(this, o, ...a); }; }
  }
  unhookWorld() {
    const W = this.g.world; if (!W) return;
    if (W._netHooked) { for (const n of ['removeBlock', 'collapse', 'fellTree', 'breakFence', 'blowCar', 'blastRubble']) if (W['_orig_' + n]) { W[n] = W['_orig_' + n]; delete W['_orig_' + n]; } W._netHooked = false; W._netRec = null; }
    if (W._netClient) { for (const n of Object.keys(W._netSaved)) W[n] = W._netSaved[n]; W._netClient = false; W._netSaved = null; }
    const B = this.g.ballistics; if (B && B._netWrapped) { B.update = B._netWrapped; B._netWrapped = null; }
  }
  // hooks called from ballistics / main on the host
  forwardHit(tk, proj, pos, dir, first) {
    const P = this.peers.get(tk.remote); if (!P) return;
    this.send(tk.remote, { t: 'hit', type: proj.type, s: proj.sh, c: proj.cal, m: proj.sh ? proj.penMul : undefined, pen: proj.pen, k: proj.drone ? 1 : undefined, p: [r2(pos.x), r2(pos.y), r2(pos.z)], d: [r3(dir.x), r3(dir.y), r3(dir.z)], o: proj.owner ? proj.owner.id : 0, pl: first && first.plate ? first.plate.id : null });
  }
  // our tank (or, on the host, an AI's) drove into somebody else's: tell the machine it runs on
  sendRam(tk, by, at, dmg) { const m = { t: 'ram', id: tk.id, o: by.id, d: Math.round(dmg), p: [r2(at.x), r2(at.y), r2(at.z)] }; if (this.host && tk.remote) this.send(tk.remote, m); else if (this.client) this.send(0, m); }
  forwardBlast(tk, proj, pt) { this.send(tk.remote, { t: 'blast', type: proj.type, s: proj.sh, c: proj.cal, p: [r2(pt.x), r2(pt.y), r2(pt.z)], o: proj.owner ? proj.owner.id : 0, hw: proj.hw ? BOOMS.indexOf(proj.hw) + 1 : undefined, m: proj.mis ? 1 : undefined }); }
  sendReport(owner, rep) {
    const r = { ...rep }; delete r.target; delete r.point; delete r.dir;
    if (rep.target) r.tid = rep.target.id; // the hit camera on the shooter's machine shows that tank
    if (rep.point && rep.dir) { r.p = rep.point.toArray().map(v => Math.round(v * 100) / 100); r.d = rep.dir.toArray().map(v => Math.round(v * 1000) / 1000); }
    this.send(owner.remote, { t: 'rep', r });
  }
  sendKill(owner, reason) { this.send(owner.remote, { t: 'kill', reason }); }
  // strikes, marks and messages (support.js). A strike is fired by the host and shown to everybody; the rest goes to the sender's team
  sendSup(m) {
    if (this.client) { this.send(0, { t: 'sup', ...m }); return; } const P = this.g.player; if (!P) return;
    if (m.k === 'art' || m.k === 'air') this.events.push(['S', P.id, m.k, m.x, m.z, m.a, m.s]); else this.teamSup(P, m, this.g.playerName(), null);
  }
  teamSup(from, m, name, but) { for (const [peer, Q] of this.peers) if (Q.tank && peer !== but && Q.tank.team === from.team) this.send(peer, { ...m, t: 'sup', o: from.id, n: name }); }
  hostSup(peer, P, m) {
    const g = this.g, t = P.tank; if (!t || !t.alive || !COOL[m.k]) return; if (m.k !== 'chat' && ![m.x, m.z].every(v => Number.isFinite(v) && Math.abs(v) < 6000)) return;
    const L = P.supAt || (P.supAt = {}), now = performance.now() / 1000; if (now - (L[m.k] ?? -999) < COOL[m.k] * 0.8) return; L[m.k] = now;
    if (m.k === 'art' || m.k === 'air') { if (!Number.isFinite(m.a) || !Number.isInteger(m.s) || m.s < 1) return; const q = { k: m.k, x: m.x, z: m.z, a: m.a, s: m.s }; g.support.launch(t, q); this.events.push(['S', t.id, q.k, q.x, q.z, q.a, q.s]); return; }
    if (!['mark', 'help', 'chat', 'radar'].includes(m.k) || m.k === 'radar' && !t.post) return; const q = { k: m.k, x: m.x, z: m.z, id: m.id, i: m.i, q: m.q };
    if (g.player && t.team === g.player.team) g.support.take(t, q, P.name); else if (m.k !== 'chat') g.support.order(t, q); this.teamSup(t, q, P.name, peer);
  }
  // pvp: no friendly fire
  friendly(owner, tk) { return ((this.host && this.pvp) || !!this.g.b10) && owner && owner !== tk && owner.team === tk.team; }
  onSpawnProjectile(owner, type, pos, vel, tracer, sh) {
    if (this.host) { if (owner) this.events.push(['s', owner.id, type, r2(pos.x), r2(pos.y), r2(pos.z), r2(vel.x), r2(vel.y), r2(vel.z), tracer ? 1 : 0, sh || 0]); }
    else if (this.client && owner && owner === this.g.player) this.send(0, { t: 'fire', type, p: [r2(pos.x), r2(pos.y), r2(pos.z)], v: [r2(vel.x), r2(vel.y), r2(vel.z)], tr: tracer ? 1 : 0, s: sh || undefined });
  }

  // ================================================================ CLIENT
  clientMsg(m) {
    const g = this.g;
    switch (m.t) {
      case 'map': { const lan = this.t instanceof AndroidLan, online = !!this.t.online, args = this.joinArgs || []; this.status('Memuat peta host…');
        if (!hasMap(m.map) || m.map === MAP_ID) { this.status('Peta host tidak dikenal — perbarui game'); this.stop(); break; }
        this.stop(); setTimeout(() => goMap(m.map, { do: 'join', lan, online, args }), 300); break; }
      case 'light': setLight(g, true); this.hello(true); break; // a room for light vehicles only
      case 'deny': this.status(m.why); g.msg && g.msg(m.why, 3); this.stop(); break;
      case 'welcome': {
        this.myId = m.you; this.kind = m.kind || 'coop'; this.myTeam = m.team || 0; this.status('Bergabung');
        g.startCoopClient(m); if (g.b10) g.b10.lives = m.b10.lives;
        if (m.ver !== VER) setTimeout(() => g.msg(`⚠ Host memakai versi game ${m.ver ? 'berbeda' : 'lama'} — perbarui kedua HP ke versi terbaru agar kamuflase & bush saling terlihat`, 7), 1500);
        this.hookClientWorld();
        this.applyEvents(m.log || [], true);
        break;
      }
      case 'you': this.myId = m.id; break;
      case 'sup': g.support.take(this.byId.get(m.o) || null, m, m.n); break;
      case 'roster': this.myId = m.you; this.syncRoster(m.l); break;
      case 'snap': this.clientSnap(m); break;
      case 'hit': {
        const P = g.player; if (!P || !P.alive) return;
        const pos = new THREE.Vector3(...m.p), dir = new THREE.Vector3(...m.d);
        const proj = { type: m.type, sh: m.s, cal: m.c, penMul: m.m, pen: m.pen, owner: this.byId.get(m.o) || null, hitTanks: new Set() }; proj.hw = m.k ? BOOMS[BOOMS.length - 1] : warhead(proj.owner, m.type); if (m.k) proj.mis = true;
        // resolve against our own armour; start the ray slightly before the impact point
        const p0 = pos.clone().addScaledVector(dir, -1.5), hits = P.raycastPlates(p0, dir, 6);
        if (!hits.length) return;
        const by = P.lastHitBy; P.lastHitBy = proj.owner; const live = P.alive, res = P.shellHit(proj, p0, dir, hits[0]); res.report.point = (res.point || pos).clone(); res.report.dir = dir.clone(); if (live && !P.alive) res.report.killed = true; if (res.report.result === 'Meleset' && P.alive) P.lastHitBy = by;
        if (m.type !== 'MG' || res.report.men) g.playerHit(res.report, proj.owner);
        break;
      }
      case 'blast': { const P = g.player; if (!P || !P.alive) return; const A = ammoOf(AMMO, { type: m.type, sh: m.s, cal: m.c }); const pt = new THREE.Vector3(...m.p); if (A.wp) { P.scorch(this.byId.get(m.o) || null); return; }
        const rep = { target: P, type: m.type, zone: 'Ledakan dekat', result: 'Kerusakan ledakan', modules: [] };
        const own = this.byId.get(m.o) || null, by = P.lastHitBy; P.lastHitBy = own || by; P.detonateOutside({ type: m.type, mis: !!m.m, hw: m.hw ? BOOMS[m.hw - 1] || BOOMS[0] : null, pen: A.pen || 0, owner: own }, pt, A, rep); if (P.alive && !rep.modules.length) P.lastHitBy = by; if (rep.modules.length) g.playerHit(rep, null); break; }
      case 'ram': { const P = g.player; if (P && P.alive) g.ramTake(P, this.byId.get(m.o) || null, new THREE.Vector3(...m.p), m.d); break; }
      case 'rep': { const r = { ...m.r, target: (m.r.tid != null && this.byId && this.byId.get(m.r.tid)) || true };
        if (m.r.p && m.r.d) { r.point = new THREE.Vector3().fromArray(m.r.p); r.dir = new THREE.Vector3().fromArray(m.r.d); } for (const k of ['nrm', 'rdir']) if (r[k]) r[k] = new THREE.Vector3(+r[k].x || 0, +r[k].y || 0, +r[k].z || 0);
        g.hitReport(r); break; }
      case 'lives': if (g.b10) g.b10.lives = m.n; break;
      case 'feed': if (m.q) { g.netFeed(m); break; } g.msg(m.k ? `${m.k} ⟶ ${m.v}` : `${m.v} hancur`, 2.5); break;
      case 'end': g.finish(m.w === this.myTeam, m.w < 0); break;
      case 'kill': g.stats.kills++; g.hud.hit(`MUSUH DIHANCURKAN · ${m.reason}`, '#c8e64a'); break;
      case 'wave': { const P = g.player; if (P && P.alive) { for (const k in P.ammo) P.addAmmo(k, 4); P.extinguishers = Math.max(P.extinguishers, 1); P.repairKits = Math.min(3, P.repairKits + 1); } g.msg(`Gelombang ${m.n}`, 3); break; }
      case 'bye': this.onNet('leave', 0, 'host'); break;
    }
  }
  // client world: structural changes only come from the host
  hookClientWorld() {
    const W = this.g.world; if (W._netClient) return; W._netClient = true; W._netSaved = {};
    const keep = n => { W._netSaved[n] = W[n]; };
    for (const n of ['damageBlock', 'explode', 'removeBlock', 'collapse', 'fellTree', 'breakFence', 'blowCar', 'flush', 'blastRubble']) keep(n);
    const S = W._netSaved, last = new Map();
    // throttled: a tank pressing into a wall calls this every frame; damage is summed per request
    const req = (op, i, d, extra = {}) => { const key = op + i, now = performance.now(), L = last.get(key);
      if (L && now - L.t < 120) { if (extra.dmg) L.dmg += extra.dmg; return; }
      const dmg = (L && now - L.t < 400 ? L.dmg : 0) + (extra.dmg || 0); last.set(key, { t: now, dmg: 0 });
      this.send(0, { t: 'w', op, i, d: d ? [r2(d.x), r2(d.z)] : null, ...extra, ...(extra.dmg !== undefined ? { dmg } : {}) }); };
    // shells are cosmetic on a client: impacts must not ask the host for anything
    const B = this.g.ballistics; if (!B._netWrapped) { const u = B.update.bind(B); B.update = dt => { this._shellCtx = true; try { u(dt); } finally { this._shellCtx = false; } }; B._netWrapped = u; }
    // our own tank pushing into things asks the host; shells are cosmetic here
    W.damageBlock = (b, dmg, dir) => { if (b.alive && this.g.player && dmg > 0 && !this._shellCtx) req('b', b.id, dir, { dmg }); return false; };
    W.explode = () => 0; W.flush = () => { W.dirty && W.dirty.clear(); };
    W.removeBlock = (b, dir) => { if (b.alive && !this._shellCtx) req('b', b.id, dir); };
    W.collapse = () => {}; W.blastRubble = () => 0;
    W.fellTree = (t, dir) => { if (t.alive && !this._shellCtx) req('t', W.trees.indexOf(t), dir); };
    W.breakFence = (f, dir) => { if (f.alive && !this._shellCtx) req('f', W.fences.indexOf(f), dir); };
    W.blowCar = (o, c) => { if (o.alive && !this._shellCtx) req('v', W.cars.indexOf(o), null, { c: c ? 1 : 0 }); };
    this.apply = { S, W };
  }
  applyEvents(list, quiet) {
    const g = this.g, W = g.world, S = W._netSaved; if (!S) return;
    for (const e of list) {
      const k = e[0];
      if (k === 'S') { if (quiet || e[1] === this.myId) continue; g.support.launch(this.byId.get(e[1]) || null, { k: e[2], x: e[3], z: e[4], a: e[5], s: e[6] }); continue; }
      if (k === 'K') { if (!quiet) for (const d of g.ballistics.list) if (d.drone && d.owner && d.owner === (e[1] === this.myId ? g.player : this.byId.get(e[1]))) downDrone(g, d, e[2] === this.myId ? g.player : this.byId.get(e[2]) || null); continue; }
      if (k === 's') { if (quiet || e[1] === this.myId) continue; this.cosmeticShot(e); continue; }
      const dir = new THREE.Vector3(e[2] || 0, 0.3, e[3] || 0); if (dir.lengthSq() < 0.1) dir.set(1, 0.3, 0); dir.normalize();
      if (k === 'b') { const b = W.blocks[e[1]]; if (b && b.alive) { S.removeBlock.call(W, b, dir, !quiet && e[4] === 1); W.dirty && W.dirty.clear(); } }
      else if (k === 'c') { const b = W.blocks[e[1]]; if (b && b.alive) { if (quiet) S.removeBlock.call(W, b, null, false); else S.collapse.call(W, b); W.dirty && W.dirty.clear(); } }
      else if (k === 't') { const t = W.trees[e[1]]; if (t && t.alive) S.fellTree.call(W, t, dir); }
      else if (k === 'f') { const f = W.fences[e[1]]; if (f && f.alive) S.breakFence.call(W, f, dir); }
      else if (k === 'r') S.blastRubble.call(W, { x: e[1], y: e[3], z: e[2] }, e[4], quiet);
      else if (k === 'v') { const o = W.cars[e[1]]; if (o && o.alive) S.blowCar.call(W, o, !!e[2]); }
    }
  }
  cosmeticShot(e) {
    const g = this.g, owner = this.byId.get(e[1]) || null, type = e[2];
    const pos = new THREE.Vector3(e[3], e[4], e[5]), vel = new THREE.Vector3(e[6], e[7], e[8]);
    if (type === 'SMK') { this._spawning = true; g.smokes.salvo(owner, pos, vel); this._spawning = false; return; }
    this._spawning = true; g.ballistics.spawn(owner, type, pos, vel, e[9] === 1, typeof e[10] === 'string' ? e[10] : ''); this._spawning = false;
    if (type === 'KAM') { gone(g, owner, pos, vel.clone().normalize(), false); return; }
    if (type === 'RKT') { if (owner && owner.ln) owner.lnAway(pos, vel.clone().normalize()); }
    else if (xgType(type)) { if (owner) awayX(owner, xgType(type).i, pos, vel.clone().normalize()); }
    else if (baseKind(type)) { if (owner && owner.g2) away2(owner, pos, vel.clone().normalize()); }
    else if (type !== 'MG' && owner && owner.M.rocket) owner.rocketAway(pos, vel.clone().normalize());
    else if (e[10] === 'can') { g.fx.muzzle(pos, vel.clone().normalize(), true); g.audio.cannon(pos, false, false); if (owner && owner.recoilImpulse) owner.recoilImpulse(); }
    else if (type === 'MG') { if (owner && owner.crewV) owner._mgSeen = owner.crewV.now; if (owner) podShot(owner); }
    else if (type !== 'MG') { g.fx.muzzle(pos, vel.clone().normalize(), true); g.audio.cannon(pos, false, !!(owner && owner.M.howitzer)); if (owner && owner.recoilImpulse) owner.recoilImpulse(); }
    else if (e[9] === 1) g.audio.mg(pos, false);
  }
  syncRoster(list) {
    const g = this.g, ids = new Set();
    for (const [id, hostTeam, camo, name, model, bp, paint, bushes] of list) {
      if (id === this.myId) continue; ids.add(id);
      const team = this.pvp ? hostTeam ^ this.myTeam : hostTeam; // locally our own team is always 0
      if (this.byId.has(id)) continue;
      const t = g.spawnTank({ team, x: 0, z: 0, yaw: 0, puppet: true, /* placed by snapshots: no tree clearing at 0,0 */ camo: team === 1 ? 'enemy' : camo, model: bp ? 'c' : model === 'c' ? 'b' : model, bp: bp || undefined, name, load: { APFSDS: 0, HEAT: 0, HE: 0, SMOKE: 0 }, paint: paint || undefined, bushList: bushes || undefined });
      t.puppet = true; t.netId = id; t.engineOn = true; t.net = null; t.netHidden = true; t.root.visible = false; this.byId.set(id, t);
    }
    for (const [id, t] of this.byId) if (!ids.has(id)) { this.byId.delete(id); this.removeTank(t); }
  }
  clientSnap(m) {
    const g = this.g;
    if (m.o !== undefined) this.objective = m.o;
    if (m.wv !== undefined) g.wave = m.wv;
    if (m.sc) this.score = m.sc;
    for (const k of m.k) {
      const t = this.byId.get(k[0]); if (!t) continue;
      this.applyPose(t, k.slice(1), false);
      const fl = k[12];
      if (!(fl & 1) && t.alive) this.puppetDie(t, fl & 4, false);
      if (t.netHidden && t.net) { t.netHidden = false; t.root.visible = true; t.pos.set(t.net.x, 0, t.net.z); t.y = t.net.y; t.yaw = t.net.yaw; }
    }
    if (m.e && m.e.length) this.applyEvents(m.e, false);
  }

  // ================================================================ shared
  applyPose(t, k, fromClient) {
    // k: [x,y,z,yaw,pitch,roll,turretYaw,gunElev,vL,vR,rpm,flags]
    t.net = { x: k[0], y: k[1], z: k[2], yaw: k[3], pitch: k[4], roll: k[5], ty: k[6], ge: k[7], at: performance.now() };
    t.vL = k[8]; t.vR = k[9]; t.v = (k[8] + k[9]) / 2; t.rpm = k[10]; t.engineOn = !!(k[11] & 8); t.steerAng = (k[11] >> 5 & 63) ? ((k[11] >> 5 & 63) - 32) / 50 : 0; t.cmdIn = !!(k[11] & 2048); if (t.lw) t.lw.up = !(k[11] & 4096);
    t.netFire = !!(k[11] & 2); t.netParts = readGroups(k[11] >> 13); if (t.puppet && t !== this.g.player) { applyGun(t, k[11] >> 25 & 63, t.netParts[4] === 2); netBurn(this.g, t); } t.deployWant = !!(k[11] & 16); if (t.sp) { t.down = t.deployWant; if (t.puppetFresh === undefined && t.down) t.deploy = 1; } // (an artillery lorry's spade)
    if (k[12] !== undefined && t.applyDamageMask && k[12] !== t.netMask) { t.netMask = k[12]; t.applyDamageMask(k[12]); } // snapped tracks, lost skirts
    if (k[13] !== undefined && t.applyWheelMask && k[13] !== t.netWheels) { t.netWheels = k[13]; t.applyWheelMask(k[13]); } // wheels torn off
    if (k[14] && t.applyTileMask && k[14] !== t.netTiles) { t.netTiles = k[14]; t.applyTileMask(k[14]); } // armour panels knocked off
    if (t.M && (t.M.mis || t.M.cpost) && t !== this.g.player) readMis(this.g, t, k[15] || 0);
    if (k[15] && t.rc) readReco(t, k[15], id => this.host ? this.g.tanks.find(o => o.id === id) : id === this.myId ? this.g.player : this.byId.get(id));
    if (t.puppetFresh === undefined) { t.puppetFresh = false; t.pos.set(k[0], 0, k[2]); t.y = k[1]; t.yaw = k[3]; t.turretYaw = k[6]; t.gunElev = k[7]; }
  }
  poseOf(t) {
    const fl = (t.alive ? 1 : 0) | (t.fire ? 2 : 0) | (t.catastrophic ? 4 : 0) | (t.engineOn ? 8 : 0) | (t.down && t.deploy > 0 ? 16 : 0) | (Math.max(1, Math.min(63, Math.round((t.steerAng || 0) * 50) + 32)) << 5) | (t.cmdIn ? 2048 : 0) | (t.lw && !t.lw.up ? 4096 : 0) | packGroups(t) << 13 | (t.gunBits || 0) << 25; // bits 5-10: how far the wheels are turned (as others see them); 11: the commander is down in his turret
    return [r2(t.pos.x), r2(t.y), r2(t.pos.z), r3(t.yaw), r3(t.pitch), r3(t.roll), r3(t.turretYaw), r3(t.gunElev), r2(t.vL), r2(t.vR), r2(t.rpm), fl, t.damageMask ? t.damageMask() : 0, t.wheelMask ? t.wheelMask() : 0, t.tileMask ? t.tileMask() : '', ...(t.rc ? [packReco(t)] : t.M.mis || t.M.cpost ? [packMis(t)] : [])]; // (last: what a recovery vehicle's crane, plough and cable do)
  }
  // destroyed puppet: same look as knockOut, without scoring/game-over logic on this machine
  puppetDie(t, catastrophic, onHost, why) {
    if (!t.alive) return;
    if (onHost) { // the host must also run its normal kill logic (AI retargeting, objectives)
      if (t._nfx) { t._nfx.ttl = 0; t._nfx = null; } t.burnSrc = burnSrc(t, catastrophic); if (catastrophic) { t.detachTurret(); t.ammoJet(t.burnSrc); } t.knockOut(why || 'Dihancurkan'); return;
    }
    t.alive = false; t.knocked = true; t.engineOn = false;
    for (const e of t.mats) e.m.color.multiplyScalar(0.28);
    { const src = burnSrc(t, catastrophic); if (t._nfx) { t._nfx.ttl = 0; t._nfx = null; } t._wsrc = src; }
    if (catastrophic) { this.g.fx.explosion(t.root.position.clone().add(new THREE.Vector3(0, 2, 0)), 3.5); this.g.audio.tankDeath(t.root.position, true); t.deathSnd = true; t.detachTurret(); t.ammoJet(t._wsrc); }
    openLid(t); burn(t, t._wsrc, 60, 1.6, true);
  }
  // per frame (after the simulation step)
  update(dt) {
    if (!this.role) return;
    const g = this.g;
    // puppets: ease toward the latest network pose, extrapolating with their speed
    for (const t of g.tanks) {
      if (!t.puppet || !t.net) continue;
      const n = t.net, age = Math.min(0.25, (performance.now() - n.at) / 1000), f = Math.min(1, dt * 14);
      const fx = Math.sin(n.yaw), fz = Math.cos(n.yaw);
      const tx = n.x + fx * t.v * age, tz = n.z + fz * t.v * age;
      t.pos.x += (tx - t.pos.x) * f; t.pos.z += (tz - t.pos.z) * f; t.y += (n.y - t.y) * f;
      const ang = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * f; };
      t.yaw = ang(t.yaw, n.yaw); t.turretYaw = ang(t.turretYaw, n.ty || 0);
      if (!Number.isFinite(t.pitch + t.roll + t.gunElev + t.turretYaw)) { t.pitch = t.roll = t.gunElev = t.turretYaw = 0; } // never let a bad pose poison the hit boxes
      t.pitch += ((n.pitch || 0) - t.pitch) * f; t.roll += ((n.roll || 0) - t.roll) * f; t.gunElev += ((n.ge || 0) - t.gunElev) * f;
      if (t.sp) t.deploy = Math.max(0, Math.min(1, t.deploy + (t.deployWant ? dt / UP : -dt / DOWN))); else if (t.M.mis && t.M.mis.vert) t.deploy = Math.max(0, Math.min(1, t.deploy + (t.deployWant ? dt / 7 : -dt / 4.5))); else if (t.spade) t.deploy = Math.max(0, Math.min(1, t.deploy + (t.deployWant ? dt / 2.4 : -dt / 1.8)));
      if (t.gunFx) t.gunFx(dt); // barrel recoil + bore smoke
      const dy = t.yaw0 === undefined ? 0 : Math.atan2(Math.sin(t.yaw - t.yaw0), Math.cos(t.yaw - t.yaw0)); t.yaw0 = t.yaw; t.yawRate += (Math.max(-2, Math.min(2, -dy / Math.max(dt, 1e-3))) - t.yawRate) * f; // (its tyres lean in a turn)
      if (t.lw) stepLift(t, dt); if (t.puppetWheels) t.puppetWheels(dt);
      if (t.alive || !t.flyingTurret) t.sync();
      if (this.host && t.damageUpdate && !t.alive) t.damageUpdate(dt); // flying turret physics
      if (!t.alive && t.flyingTurret && t.damageUpdate) t.damageUpdate(dt);
    }
    this.sendT -= dt; if (this.sendT > 0) return; this.sendT = 1 / (this.t.online ? NET_HZ : this.peers.size > 8 ? 10 : SNAP_HZ); // less often with many players
    if (this.host) {
      if (!this.peers.size) { this.events.length = 0; return; }
      const sig = g.tanks.map(t => t.id).join(','); if (sig !== this.sig) { this.sig = sig; this.sendRoster(); } // new waves, respawns
      const k = g.tanks.map(t => [t.id, ...this.poseOf(t)]);
      const msg = { t: 'snap', k, e: this.events, wv: g.wave, o: g.objective ? g.objective() : '', sc: g.b10 ? g.b10.score() : g.pvpState ? [g.pvpState.score[0], g.pvpState.score[1], g.pvpState.target, Math.max(0, Math.round(g.pvpState.end - g.clock))] : undefined };
      this.events = [];
      this.send(-1, msg);
    } else if (this.client && g.player && g.running) {
      const P = g.player; this.send(0, { t: 'st', k: this.poseOf(P), why: P.knockReason, kb: !P.alive && P.lastHitBy ? P.lastHitBy.netId : undefined });
    }
  }
}
