const { app, BrowserWindow, Menu, session, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const DIST_DIR = path.join(__dirname, 'dist');
const ICON_PATH = path.join(__dirname, 'assets', 'icon.png');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

let localServer = null;
let mainWindow = null;

function buildCleanChromeUserAgent(rawUa) {
  return (rawUa || '')
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*safenest-parent-windows\/[^\s]+/gi, '')
    .trim();
}

function startLocalStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === '/') relPath = '/index.html';

      const candidate = path.normalize(path.join(DIST_DIR, relPath));
      if (!candidate.startsWith(DIST_DIR + path.sep) && candidate !== DIST_DIR) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      let filePath = candidate;
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        if (!path.extname(relPath)) {
          filePath = path.join(DIST_DIR, 'index.html');
        } else {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        server.listen(0, '127.0.0.1');
      } else {
        reject(err);
      }
    });

    server.on('listening', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });

    server.listen(4173, '127.0.0.1');
  });
}

function isAuthPopupUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    return (
      u.hostname === 'accounts.google.com' ||
      u.hostname === 'apis.google.com' ||
      u.hostname === 'localhost' ||
      u.hostname.endsWith('.firebaseapp.com') ||
      u.hostname.endsWith('.web.app')
    );
  } catch {
    return false;
  }
}

async function createMainWindow() {
  const cleanUa = buildCleanChromeUserAgent(app.userAgentFallback);
  if (cleanUa) {
    app.userAgentFallback = cleanUa;
    session.defaultSession.setUserAgent(cleanUa);
  }

  const { server, port } = await startLocalStaticServer();
  localServer = server;

  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    title: 'SafeNest Parent',
    icon: ICON_PATH,
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAuthPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          parent: mainWindow,
          autoHideMenuBar: true,
          icon: ICON_PATH,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
          },
        },
      };
    }
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://localhost:${port}/`);
}

app.whenReady().then(async () => {
  await createMainWindow();

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (localServer) {
    localServer.close();
    localServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
