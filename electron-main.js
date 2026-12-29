const { app, BrowserWindow, session } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_URL = 'https://videocall-c4ok.onrender.com';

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
