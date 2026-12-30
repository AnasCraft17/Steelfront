// Checks a running internet server (Node 22+):  node server/check.mjs [ws://127.0.0.1:8790 | wss://steelfront.<account>.workers.dev]
// Local server: cd server && npm ci && npx wrangler dev --port 8790
const U = process.argv[2] || 'ws://127.0.0.1:8790', mine = r => r.filter(x => x.v === 999999); // (a version of its own: no player sees or joins these rooms)
const H = U.replace(/^ws/, 'http'), sleep = ms => new Promise(r => setTimeout(r, ms)), rooms = async () => mine(await (await fetch(H + '/rooms')).json());
const open = q => { const w = new WebSocket(U + '/ws?' + q); w.got = []; w.shut = false; w.onmessage = m => w.got.push(m.data); w.onclose = () => w.shut = true; w.onerror = () => console.log('tidak tersambung'); return w; };
const ok = (c, n) => { console.log((c ? 'ok   ' : 'GAGAL') + ' ' + n); if (!c) process.exitCode = 1; };
const h = open('role=host&max=3&kind=pvp&map=kota&name=An%3Cb%3Eas&ver=999999&pub=1'); await sleep(500);
const code = JSON.parse(h.got[0]).d; ok(/^[A-Z2-9]{5}$/.test(code), 'kode ' + code);
let r = await rooms(); ok(r.length === 1 && r[0].n === 'Anbas' && r[0].p === 1 && r[0].x === 3, 'daftar ' + JSON.stringify(r));
const a = open('role=client&room=' + code.toLowerCase()), b = open('role=client&room=' + code); await sleep(400);
const c = open('role=client&room=' + code), d = open('role=client&room=ZZZZZ'); await sleep(2000);
ok(/penuh/.test(c.got[0]) && c.shut, 'penuh'); ok(/tidak ditemukan/.test(d.got[0]) && d.shut, 'tak ada');
r = await rooms(); ok(r[0].p === 3, 'jumlah pemain'); a.send('halo'); await sleep(200); const ids = h.got.map(JSON.parse).filter(m => m.k === 'join').map(m => m.p); ok(h.got.some(m => { m = JSON.parse(m); return m.k === 'msg' && m.d === 'halo'; }), 'klien ke host');
h.send(JSON.stringify({ to: -1, d: 'semua' })); h.send(JSON.stringify({ to: ids[0], d: 'satu' })); h.send('rusak{'); await sleep(300);
const n = (w, t) => w.got.filter(m => m.includes(t)).length; ok(n(a, 'semua') === 1 && n(b, 'semua') === 1 && n(a, 'satu') + n(b, 'satu') === 1, 'host ke semua / satu');
a.send('ping'); await sleep(200); ok(a.got.at(-1) === 'pong' && !h.got.some(m => m.includes('ping')), 'ping');
let k = 0; h.addEventListener('message', () => k++); for (let i = 0; i < 100; i++) b.send('x' + i); await sleep(500); ok(k === 100, 'laju 100 pesan');
for (let i = 0; i < 400; i++) b.send('banjir'); await sleep(500); ok(b.shut && h.got.some(m => JSON.parse(m).k === 'leave'), 'banjir diputus'); r = await rooms(); ok(r[0].p === 2, 'jumlah turun');
const big = JSON.stringify({ to: -1, d: 'B'.repeat(300000) }); h.send(big); await sleep(400); ok(a.got.at(-1).length > 300000, 'pesan 300 KB');
const p = open('role=host&max=4&name=Privat&ver=999999&pub=0'); await sleep(300); r = await rooms(); ok(r.length === 1, 'privat tidak tampil'); p.close();
h.close(); await sleep(500); ok(a.shut && a.got.some(m => m.includes('"leave"')), 'host keluar'); ok((await rooms()).length === 0, 'daftar kosong'); process.exit();
