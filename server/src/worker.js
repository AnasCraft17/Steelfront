// Steel Front internet server: a list of open rooms and a relay between the players of a room.
// The battle itself runs on the host's device, as on a local network; this only passes messages on.
//   GET /rooms                                         open public rooms, as JSON
//   WS  /ws?role=host&max=&kind=&map=&name=&ver=&pub=  opens a room; the server picks its code
//   WS  /ws?role=client&room=CODE                      joins it
// Same envelopes as tools/coop-relay.mjs: {k:'open'|'join'|'leave'|'msg'|'error', p:peerId, d:text}.
// The host sends {to: peerId | -1, d: text}; a client sends plain text (it goes to the host). 'ping' is answered with 'pong'.
import { DurableObject } from 'cloudflare:workers';

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0, 1: they are easily mixed up
const KINDS = ['coop', 'pvp', 'pvp10', 'pvplt', 'cooplt', 'sandbox']; // the modes a room can have (js/main.js, KIND); an unknown one is listed as co-op
const CHECK = 60e3, DEAD = 100e3, LISTED = 200e3; // look after a room every minute; no ping for this long: gone; list entries expire
const MAX_MSG = 900e3, RATE = { host: 400, client: 120 }; // characters per message, messages per second
const CORS = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };

const code = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => ABC[b % ABC.length]).join('');
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069<>&]/g, '').trim().slice(0, n);
const env = (k, p, d) => JSON.stringify({ k, p, d });

export default {
  async fetch(req, e) {
    const u = new URL(req.url);
    if (u.pathname === '/rooms') return Response.json(await e.LOBBY.get(e.LOBBY.idFromName('main')).list(), { headers: CORS });
    if (u.pathname !== '/ws') return new Response('Steel Front server OK', { headers: CORS });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', { status: 426, headers: CORS });
    const host = u.searchParams.get('role') === 'host';
    const id = host ? code() : (u.searchParams.get('room') || '').toUpperCase();
    if (!host && !/^[A-Z2-9]{5}$/.test(id)) return refuse('Room tidak ditemukan');
    u.searchParams.set('room', id);
    return e.ROOM.get(e.ROOM.idFromName(id)).fetch(new Request(u, req));
  },
};

// a WebSocket that only says why not (a browser cannot read an HTTP error of a refused WebSocket)
function refuse(why) {
  const [a, b] = Object.values(new WebSocketPair()); b.accept(); b.send(env('error', 0, why)); b.close(1000, 'refused');
  return new Response(null, { status: 101, webSocket: a });
}

export class Room extends DurableObject {
  constructor(ctx, e) {
    super(ctx, e); this.rate = new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // answered without waking the room
  }
  // everything about the room is kept with the host's socket, so that a sleeping room comes back complete
  host() { return this.ctx.getWebSockets('host').find(w => w.readyState === 1 && !(w.deserializeAttachment() || {}).gone) || null; }
  clients() { return this.ctx.getWebSockets('client').filter(w => w.readyState === 1 && !(w.deserializeAttachment() || {}).gone); }
  lobby() { return this.env.LOBBY.get(this.env.LOBBY.idFromName('main')); }
  async list(h, n) { const a = h.deserializeAttachment(); if (a.pub) await this.lobby().put({ c: a.c, n: a.n, k: a.k, m: a.m, v: a.v, x: a.x, p: n + 1 }); }

  async fetch(req) {
    const q = new URL(req.url).searchParams, c = q.get('room'), H = this.host();
    if (q.get('role') === 'host') {
      if (H) return refuse('Kode room bentrok, coba lagi');
      const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b, ['host']);
      const kind = KINDS.includes(q.get('kind')) ? q.get('kind') : 'coop', top = kind.startsWith('pvp') ? 20 : 10;
      b.serializeAttachment({ host: 1, at: Date.now(), c, n: clean(q.get('name'), 16) || 'Host', k: kind, m: clean(q.get('map'), 16), v: +q.get('ver') || 0, x: Math.max(2, Math.min(top, +q.get('max') || 4)), pub: q.get('pub') === '1' ? 1 : 0, next: 1 });
      b.send(env('open', 0, c)); await this.ctx.storage.setAlarm(Date.now() + CHECK); await this.list(b, 0);
      return new Response(null, { status: 101, webSocket: a });
    }
    if (!H) return refuse('Room tidak ditemukan');
    const A = H.deserializeAttachment(), n = this.clients().length;
    if (n >= A.x - 1) return refuse(`Room penuh (${A.x} pemain)`);
    const [a, b] = Object.values(new WebSocketPair()), id = A.next++; H.serializeAttachment(A);
    this.ctx.acceptWebSocket(b, ['client', 'p' + id]); b.serializeAttachment({ id, at: Date.now() });
    b.send(env('open', 0, c)); H.send(env('join', id, '')); await this.list(H, n + 1); // (no addresses: players do not see each other's IP)
    return new Response(null, { status: 101, webSocket: a });
  }

  webSocketMessage(ws, text) {
    if (typeof text !== 'string') return;
    const A = ws.deserializeAttachment() || {}; if (A.gone) return;
    const s = Math.floor(Date.now() / 1000), r = this.rate.get(ws) || { s, n: 0 }; if (r.s !== s) { r.s = s; r.n = 0; } r.n++; this.rate.set(ws, r);
    if (text.length > MAX_MSG || r.n > (A.host ? RATE.host : RATE.client)) { ws.close(1008, 'too much'); return this.gone(ws); }
    if (!A.host) { const h = this.host(); if (h) h.send(env('msg', A.id, text)); return; }
    let m; try { m = JSON.parse(text); } catch { return; } if (typeof m.d !== 'string') return;
    const out = env('msg', 0, m.d), to = m.to === undefined || m.to === -1 ? this.clients() : this.ctx.getWebSockets('p' + m.to);
    for (const w of to) try { w.send(out); } catch { /* it is closing */ }
  }
  webSocketClose(ws) { return this.gone(ws); }
  webSocketError(ws) { return this.gone(ws); }

  async gone(ws) {
    const A = ws.deserializeAttachment() || {}; if (A.gone) return; ws.serializeAttachment({ ...A, gone: 1 }); this.rate.delete(ws);
    try { ws.close(1000, 'bye'); } catch { /* already closed */ }
    if (A.host) {
      for (const w of this.clients()) { try { w.send(env('leave', 0, 'host')); w.close(1000, 'host left'); } catch { /* closing */ } w.serializeAttachment({ gone: 1 }); }
      await this.ctx.storage.deleteAlarm(); if (A.pub) await this.lobby().drop(A.c); return;
    }
    const h = this.host(); if (h) { h.send(env('leave', A.id, '')); await this.list(h, this.clients().length); }
  }
  // once a minute: drop the players whose phone went silent, keep the room on the list
  async alarm() {
    const now = Date.now();
    for (const w of this.ctx.getWebSockets()) { const A = w.deserializeAttachment() || {}, t = this.ctx.getWebSocketAutoResponseTimestamp(w); if (!A.gone && now - Math.max(A.at || 0, t ? t.getTime() : 0) > DEAD) await this.gone(w); }
    const h = this.host(); if (!h) return; await this.list(h, this.clients().length); await this.ctx.storage.setAlarm(now + CHECK);
  }
}

export class Lobby extends DurableObject {
  async put(r) { await this.ctx.storage.put(r.c, { ...r, t: Date.now() }); }
  async drop(c) { await this.ctx.storage.delete(c); }
  async list() {
    const out = [], old = []; for (const [c, r] of await this.ctx.storage.list({ limit: 300 })) { if (Date.now() - r.t > LISTED) old.push(c); else { const { t, ...pub } = r; out.push(pub); } }
    if (old.length) await this.ctx.storage.delete(old.slice(0, 128));
    return out.sort((a, b) => b.p - a.p).slice(0, 100);
  }
}
