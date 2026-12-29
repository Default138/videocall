const { app, BrowserWindow, session, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_URL = 'https://videocall-c4ok.onrender.com';

function createPickerWindow(parent, sources) {
  return new Promise((resolve) => {
    let settled = false;
    let picker;

    const finish = (choice) => {
      if (settled) return;
      settled = true;
      resolve(choice);
      if (picker && !picker.isDestroyed()) picker.close();
    };

    const escapeHtml = (str) =>
      String(str).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[c]));

    const cards = sources.map((src, i) => `
      <button class="card" type="button" onclick="document.title='PICK:${i}'">
        <img src="${src.thumbnail.toDataURL()}" alt="" />
        <span>${escapeHtml(src.name)}</span>
      </button>
    `).join('');

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Compartilhar tela</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 18px; background: #0b0720; color: #f8fafc; font: 14px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  h2 { margin: 0 0 14px; font-size: 1.05rem; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; max-height: 360px; overflow-y: auto; padding-right: 4px; }
  .card { display: flex; flex-direction: column; gap: 8px; padding: 8px; border-radius: 12px; border: 1px solid rgba(139,168,255,0.25); background: rgba(24,18,62,0.85); color: inherit; cursor: pointer; text-align: left; }
  .card:hover { border-color: #1b78ff; background: rgba(27,120,255,0.22); }
  .card img { width: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: 8px; background: #050312; }
  .card span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; font-size: 0.85rem; }
  .footer { display: flex; justify-content: flex-end; margin-top: 14px; }
  .cancel { padding: 8px 16px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.2); background: transparent; color: #cbd5e1; cursor: pointer; font-weight: 600; }
  .cancel:hover { background: rgba(255,255,255,0.1); color: #fff; }
</style>
</head>
<body>
  <h2>Escolha qual tela ou janela compartilhar</h2>
  <div class="grid">${cards}</div>
  <div class="footer">
    <button class="cancel" type="button" onclick="document.title='CANCEL'">Cancelar</button>
  </div>
</body>
</html>`;

    const tmpFile = path.join(app.getPath('temp'), 'videocall-screen-picker.html');
    fs.writeFileSync(tmpFile, html, 'utf8');

    const safeParent = parent && !parent.isDestroyed() ? parent : undefined;
    picker = new BrowserWindow({
      width: 660,
      height: 490,
      parent: safeParent,
      modal: Boolean(safeParent),
      autoHideMenuBar: true,
      resizable: false,
      backgroundColor: '#0b0720',
      title: 'Compartilhar tela',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    picker.on('page-title-updated', (event, title) => {
      event.preventDefault();
      if (title.startsWith('PICK:')) {
        const idx = Number(title.slice(5));
        finish(sources[idx] || null);
      } else if (title === 'CANCEL') {
        finish(null);
      }
    });

    picker.on('closed', () => finish(null));
    picker.loadFile(tmpFile);
  });
}

function createWindow() {
  const iconPath = path.join(__dirname, 'icon.png');
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'VideoCall',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = ['media', 'mediaKeySystem', 'display-capture', 'notifications', 'fullscreen'];
    callback(allowed.includes(permission));
  });

  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const allSources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 320, height: 180 }
      });
      const filtered = allSources.filter(
        (s) => s.id.startsWith('screen:') || (s.name && !s.thumbnail.isEmpty())
      );
      const sources = filtered.length ? filtered : allSources;
      if (!sources.length) return callback({});

      const chosen = await createPickerWindow(win, sources);
      if (!chosen) return callback({});

      callback({
        video: chosen,
        ...(request.audioRequested && chosen.id.startsWith('screen:') ? { audio: 'loopback' } : {})
      });
    } catch {
      callback({});
    }
  });

  const loadingHtml = `
    data:text/html;charset=utf-8,
    <body style="margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;background:#111827;color:#fff;font-family:sans-serif;">
      <h2>Conectando ao servidor VideoCall...</h2>
      <p style="color:#9ca3af;">A primeira conexao pode levar ate 50 segundos se o servidor estiver em repouso.</p>
    </body>
  `;
  win.loadURL(loadingHtml);
  win.loadURL(APP_URL);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
