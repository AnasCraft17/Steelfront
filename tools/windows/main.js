// Steel Front for Windows: the web game in a window of its own, with every file on the disk (tools/prepare_windows.sh fills www/).
// F11: full screen. `--smoke <file.png>`: start, wait for the menu, save a picture and quit (the test in the build).
const { app, BrowserWindow, Menu, net, protocol, session, shell } = require('electron'), path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const HOST = 'steelfront.localhost', HOME = `http://${HOST}/`, WWW = path.join(__dirname, 'www'); // served inside the app, no port is opened; one fixed address keeps the saved progress
const si = process.argv.indexOf('--smoke'), smoke = si > 0 ? path.resolve(process.argv[si + 1] || 'smoke.png') : null;
if (smoke) app.setPath('userData', path.join(app.getPath('temp'), 'steelfront-smoke-' + process.pid));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('ignore-gpu-blocklist');
if (!app.requestSingleInstanceLock()) app.quit(); else {
  let win = null; app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    protocol.handle('http', async req => {
      const u = new URL(req.url); if (u.hostname !== HOST) return net.fetch(req, { bypassCustomProtocolHandlers: true });
      const f = path.join(WWW, path.normalize(decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))); if (!f.startsWith(WWW + path.sep) || !fs.existsSync(f)) return new Response('not found', { status: 404 });
      return net.fetch(pathToFileURL(f).href);
    });
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((wc, what, ok) => ok(['pointerLock', 'fullscreen', 'clipboard-sanitized-write'].includes(what) && wc.getURL().startsWith(HOME)));
    win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 450, backgroundColor: '#0d1210', title: 'Steel Front', show: !smoke, icon: path.join(__dirname, 'icon.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: !smoke } });
    if (!smoke) win.maximize();
    const out = url => { if (/^https:\/\//.test(url)) shell.openExternal(url); };
    win.webContents.setWindowOpenHandler(({ url }) => { out(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(HOME)) { e.preventDefault(); out(url); } });
    win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
    win.loadURL(HOME); if (smoke) test(win);
  });
}
async function test(win) {
  const log = []; win.webContents.on('console-message', e => { if (e.level === 'error') log.push(e.message); }); let code = 1;
  try {
    const js = s => win.webContents.executeJavaScript(s), until = async (s, t) => { for (const end = Date.now() + t; Date.now() < end;) { if (await js(s).catch(() => false)) return; await new Promise(r => setTimeout(r, 500)); } throw new Error('timeout: ' + s); };
    await until(`!!window.__game && document.getElementById('boot').classList.contains('hidden')`, 240000); console.log('menu ready', app.getVersion(), await js(`navigator.platform + ' ' + isSecureContext + ' ' + location.href`));
    await js(`document.getElementById('whatsNew').classList.add('hidden'); window.__game.startMode('training'); 1`); await until(`window.__game.running && !!window.__game.player && window.__game.player.crewV.list.length > 0`, 120000); await new Promise(r => setTimeout(r, 5000));
    console.log('battle running, tanks', await js('window.__game.tanks.length')); fs.writeFileSync(smoke, (await win.webContents.capturePage()).toPNG()); code = 0;
  } catch (e) { console.log('FAILED', e.message); }
  if (log.length) console.log('page errors:\n' + log.slice(0, 10).join('\n')); app.exit(code);
}
