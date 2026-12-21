#!/usr/bin/env node
// Steel Front co-op relay for browsers (no dependencies). Phones on the same Wi-Fi use the built-in LAN mode
// instead; this relay is for playing from a PC browser or testing.
//   node tools/coop-relay.mjs [port=47800]
// Clients connect to ws://<this-pc>:<port>/?room=<name>&role=host|client (host may add &max=2..20 players).
// Everything the relay sends is an envelope {k:'open'|'join'|'leave'|'msg'|'error', p:peerId, d:text}.
// The host sends {to: peerId | -1, d: text}; a client sends plain text (it goes to the host).
import http from 'http'; import crypto from 'crypto';

const PORT = +process.argv[2] || 47800;
const rooms = new Map(); // room -> { host, clients: Map<id, sock>, next }

function frame(text) {
  const p = Buffer.from(text, 'utf8'), n = p.length;
  const h = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x81; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  return Buffer.concat([h, p]);
}
const send = (s, obj) => { if (s && !s.destroyed) s.write(frame(typeof obj === 'string' ? obj : JSON.stringify(obj))); };

function attach(sock, onText, onClose) {
  let buf = Buffer.alloc(0), frag = [];
  sock.on('data', d => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80; let len = buf[1] & 127, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      const mo = off; if (masked) off += 4; if (buf.length < off + len) return;
      const pl = buf.subarray(off, off + len); if (masked) for (let i = 0; i < len; i++) pl[i] ^= buf[mo + (i & 3)];
      buf = buf.subarray(off + len);
      if (op === 8) { sock.end(Buffer.from([0x88, 0])); return; }
      if (op === 9) { sock.write(Buffer.concat([Buffer.from([0x8a, pl.length]), pl])); continue; }
      if (op === 1 || op === 0) { frag.push(Buffer.from(pl)); if (fin) { onText(Buffer.concat(frag).toString('utf8')); frag = []; } }
    }
  });
  sock.on('close', onClose); sock.on('error', () => {});
}

const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/plain' }); r.end('Steel Front co-op relay. Rooms: ' + [...rooms.keys()].join(', ')); });
srv.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key']; if (!key) return sock.destroy();
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  sock.setNoDelay(true);
  const u = new URL(req.url, 'http://x'), room = (u.searchParams.get('room') || 'default').slice(0, 32), role = u.searchParams.get('role');
  if (role === 'host') {
    const old = rooms.get(room); if (old && old.host && !old.host.destroyed) { send(sock, { k: 'error', p: 0, d: 'Room sudah dipakai host lain' }); return sock.end(); }
    const max = Math.max(2, Math.min(20, +u.searchParams.get('max') || 4));
    const R = { host: sock, clients: new Map(), next: 1, max }; rooms.set(room, R);
    send(sock, { k: 'open', p: 0, d: room });
    attach(sock, t => { let m; try { m = JSON.parse(t); } catch { return; }
      const env = JSON.stringify({ k: 'msg', p: 0, d: m.d });
      if (m.to === -1 || m.to === undefined) for (const c of R.clients.values()) send(c, env); else send(R.clients.get(m.to), env);
    }, () => { for (const c of R.clients.values()) { send(c, { k: 'leave', p: 0, d: 'host' }); c.end(); } if (rooms.get(room) === R) rooms.delete(room); });
    console.log('host opened room', room);
  } else {
    const R = rooms.get(room); if (!R || !R.host || R.host.destroyed) { send(sock, { k: 'error', p: 0, d: 'Room tidak ditemukan' }); return sock.end(); }
    if (R.clients.size >= R.max - 1) { send(sock, { k: 'error', p: 0, d: `Room penuh (${R.max} pemain)` }); return sock.end(); }
    const id = R.next++; R.clients.set(id, sock);
    send(sock, { k: 'open', p: 0, d: room }); send(R.host, { k: 'join', p: id, d: req.socket.remoteAddress || '' });
    attach(sock, t => send(R.host, { k: 'msg', p: id, d: t }), () => { R.clients.delete(id); send(R.host, { k: 'leave', p: id, d: '' }); });
    console.log('client', id, 'joined room', room);
  }
});
srv.listen(PORT, () => console.log('Steel Front co-op relay on port', PORT));
