import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  shell,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { AppConfig } from '../shared/types';
import { AppAutoUpdater } from './autoUpdater';
import { ConfigStore } from './configStore';
import { GameWindowManager } from './gameWindowManager';

// Chromium 硬件加速与 WebRTC 云游戏低延迟参数
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-accelerated-video-decode');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// 单实例锁：避免重复打开多个主启动器窗口导致配置冲突
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (isBossHidden) {
      toggleBossKey();
      return;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let isBossHidden = false;
let configStore: ConfigStore;
let gameWindowManager: GameWindowManager;
let updater: AppAutoUpdater;

function getAppIconPath(): string {
  return app.isPackaged
    ? path.join(__dirname, '../dist/icon.png')
    : path.join(__dirname, '../public/icon.png');
}

function isDarkTheme(): boolean {
  const theme = configStore?.get().settings.theme ?? 'system';
  return theme === 'dark' || (theme === 'system' && nativeTheme.shouldUseDarkColors);
}

function toggleBossKey(): void {
  if (isBossHidden) {
    isBossHidden = false;
    createTray();
    gameWindowManager?.restoreAllFromBossKey();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  } else {
    isBossHidden = true;
    gameWindowManager?.hideAllForBossKey();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.hide();
    }
    if (tray) {
      tray.destroy();
      tray = null;
    }
  }
}

function registerBossKeyShortcut(): void {
  globalShortcut.unregisterAll();
  const combo = configStore?.get().settings.bossKey?.trim();
  if (!combo) return;
  try {
    const accelerator = combo.replace(/\bCtrl\b/gi, 'CommandOrControl');
    globalShortcut.register(accelerator, () => {
      toggleBossKey();
    });
  } catch {
    // 忽略无效快捷键或被系统占用的快捷键
  }
}

function quitAppCleanly(): void {
  isQuitting = true;
  configStore?.flushSync();
  gameWindowManager?.destroyAll();
  gameWindowManager?.dispose();
  tray?.destroy();
  tray = null;
  app.quit();
}

function createTray(): void {
  if (tray) return;
  const iconPath = getAppIconPath();
  const img = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    : nativeImage.createEmpty();

  tray = new Tray(img);
  tray.setToolTip('CloudGame Hub');

  const showFromTray = () => {
    if (isBossHidden) {
      toggleBossKey();
      return;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  };

  tray.on('click', showFromTray);
  tray.on('double-click', showFromTray);

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示主界面', click: showFromTray },
    { label: '老板键（隐藏 / 恢复全部窗口）', click: () => toggleBossKey() },
    { type: 'separator' },
    { label: '退出 CloudGame Hub', click: () => quitAppCleanly() },
  ]);
  tray.setContextMenu(contextMenu);
}

function showMainCloseChoice(
  parent: BrowserWindow,
  dark: boolean
): Promise<{ action: 'cancel' | 'tray' | 'exit'; remember: boolean }> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: { action: 'cancel' | 'tray' | 'exit'; remember: boolean }) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };

    const modal = new BrowserWindow({
      parent,
      modal: true,
      width: 420,
      height: 240,
      resizable: false,
      minimizable: false,
      maximizable: false,
      frame: false,
      transparent: true,
      show: false,
      backgroundColor: '#00000000',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    const bg = dark ? '#0f172a' : '#ffffff';
    const border = dark ? '#334155' : '#cbd5e1';
    const textPrimary = dark ? '#f8fafc' : '#0f172a';
    const textMuted = dark ? '#94a3b8' : '#475569';
    const btnBg = dark ? '#1e293b' : '#f1f5f9';
    const btnHover = dark ? '#334155' : '#e2e8f0';

    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Segoe UI', -apple-system, sans-serif;
    background: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100vh;
    padding: 12px;
    user-select: none;
  }
  .card {
    width: 100%;
    background: ${bg};
    border: 1px solid ${border};
    border-radius: 14px;
    padding: 22px 22px 18px;
    box-shadow: 0 18px 44px rgba(0, 0, 0, ${dark ? '0.6' : '0.2'});
    color: ${textPrimary};
  }
  .title { font-size: 16px; font-weight: 700; margin-bottom: 8px; }
  .desc { font-size: 13px; line-height: 1.6; color: ${textMuted}; margin-bottom: 14px; }
  .remember {
    display: flex; align-items: center; gap: 8px;
    font-size: 12px; color: ${textMuted}; margin-bottom: 18px; cursor: pointer;
  }
  .actions { display: flex; justify-content: flex-end; gap: 8px; }
  button {
    font-family: inherit; font-size: 13px; font-weight: 600;
    padding: 8px 14px; border-radius: 8px; border: 1px solid transparent; cursor: pointer;
  }
  .cancel { background: ${btnBg}; color: ${textPrimary}; border-color: ${border}; }
  .cancel:hover { background: ${btnHover}; }
  .tray { background: #6366f1; color: #fff; }
  .tray:hover { background: #4f46e5; }
  .exit { background: #ef4444; color: #fff; }
  .exit:hover { background: #dc2626; }
</style>
</head>
<body>
  <div class="card">
    <div class="title">关闭 CloudGame Hub</div>
    <div class="desc">请选择关闭主窗口时的操作（可在设置中随时修改）：</div>
    <label class="remember">
      <input type="checkbox" id="rememberChk" style="accent-color:#6366f1;" />
      记住我的选择，下次不再询问
    </label>
    <div class="actions">
      <button class="cancel" id="cancelBtn">取消</button>
      <button class="tray" id="trayBtn">最小化到托盘</button>
      <button class="exit" id="exitBtn">直接退出</button>
    </div>
  </div>
  <script>
    const rem = () => document.getElementById('rememberChk').checked ? '1' : '0';
    document.getElementById('cancelBtn').onclick = () => { document.title = 'RES:cancel:0'; };
    document.getElementById('trayBtn').onclick = () => { document.title = 'RES:tray:' + rem(); };
    document.getElementById('exitBtn').onclick = () => { document.title = 'RES:exit:' + rem(); };
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.title = 'RES:cancel:0';
    });
  </script>
</body>
</html>`;

    modal.on('page-title-updated', (_e, title) => {
      if (title.startsWith('RES:')) {
        const [, action, rememberFlag] = title.split(':');
        if (!modal.isDestroyed()) modal.close();
        finish({
          action: action as 'cancel' | 'tray' | 'exit',
          remember: rememberFlag === '1',
        });
      }
    });

    modal.on('closed', () => finish({ action: 'cancel', remember: false }));
    modal.once('ready-to-show', () => {
      if (!modal.isDestroyed()) modal.show();
    });
    modal.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  });
}

function updateTitleBarOverlay(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const dark = isDarkTheme();
  try {
    mainWindow.setTitleBarOverlay({
      color: '#00000000',
      symbolColor: dark ? '#e2e8f0' : '#0f172a',
      height: 36,
    });
  } catch {
    // 仅 Windows/Linux 支持 setTitleBarOverlay
  }
}

function createMainWindow(): void {
  const iconPath = getAppIconPath();
  const dark = isDarkTheme();

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 960,
    minHeight: 600,
    title: 'CloudGame Hub',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: dark ? '#070b14' : '#f1f5f9',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#00000000',
      symbolColor: dark ? '#e2e8f0' : '#0f172a',
      height: 36,
    },
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.removeMenu();

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  let askingClose = false;
  mainWindow.on('close', (event) => {
    if (isQuitting) return;
    const action = configStore.get().settings.closeAction;
    if (action === 'tray') {
      event.preventDefault();
      mainWindow?.hide();
      return;
    }
    if (action === 'exit') {
      quitAppCleanly();
      return;
    }

    event.preventDefault();
    if (askingClose || !mainWindow) return;
    askingClose = true;

    showMainCloseChoice(mainWindow, isDarkTheme()).then((res) => {
      askingClose = false;
      if (res.action === 'cancel') return;
      if (res.remember) {
        const current = configStore.get();
        configStore.save({
          ...current,
          settings: { ...current.settings, closeAction: res.action },
        });
      }
      if (res.action === 'tray') {
        mainWindow?.hide();
      } else if (res.action === 'exit') {
        quitAppCleanly();
      }
    });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('config:get', () => configStore.get());

  ipcMain.handle('config:save', (_event, next: AppConfig) => {
    const prev = configStore.get();
    const saved = configStore.save(next);
    if (prev.settings.bossKey !== saved.settings.bossKey) {
      registerBossKeyShortcut();
    }
    if (prev.settings.theme !== saved.settings.theme) {
      updateTitleBarOverlay();
    }
    return saved;
  });

  ipcMain.handle('config:export', async () => {
    if (!mainWindow) return { canceled: true };
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出 CloudGame Hub 配置',
      defaultPath: 'cloudgame-hub-config.json',
      filters: [{ name: 'JSON 配置文件', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }
    configStore.exportToFile(result.filePath);
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle('config:import', async () => {
    if (!mainWindow) return { canceled: true };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '导入 CloudGame Hub 配置',
      filters: [{ name: 'JSON 配置文件', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }
    try {
      const config = configStore.importFromFile(result.filePaths[0]);
      registerBossKeyShortcut();
      updateTitleBarOverlay();
      return { canceled: false, config };
    } catch (err) {
      return {
        canceled: false,
        error: err instanceof Error ? err.message : '配置文件解析失败',
      };
    }
  });

  ipcMain.handle('icon:pick', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择游戏图标',
      filters: [{ name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'webp', 'ico', 'svg'] }],
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const ext = path.extname(filePath).slice(1).toLowerCase();
    const mimeMap: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      ico: 'image/x-icon',
      svg: 'image/svg+xml',
    };
    const mime = mimeMap[ext] || 'image/png';
    const base64 = fs.readFileSync(filePath).toString('base64');
    return `data:${mime};base64,${base64}`;
  });

  ipcMain.handle('icon:fetch-favicon', async (_event, rawUrl: string) => {
    try {
      const parsed = new URL(rawUrl);
      const fallbackIco = `${parsed.origin}/favicon.ico`;
      try {
        const res = await fetch(rawUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const html = await res.text();
          const match = html.match(
            /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["']/i
          );
          if (match && match[1]) {
            return new URL(match[1], rawUrl).toString();
          }
        }
      } catch {
        // Fallback to /favicon.ico
      }
      return fallbackIco;
    } catch {
      return null;
    }
  });

  ipcMain.handle('url:fetch-meta', async (_event, rawUrl: string) => {
    try {
      const parsed = new URL(rawUrl);
      const fallbackIco = `${parsed.origin}/favicon.ico`;
      let title: string | undefined;
      let icon: string | undefined = fallbackIco;

      try {
        const res = await fetch(rawUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36' },
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const html = await res.text();
          const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
          if (titleMatch && titleMatch[1]) {
            const decoded = titleMatch[1]
              .replace(/\s+/g, ' ')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&#39;/g, "'")
              .trim();
            if (decoded) title = decoded;
          }
          const iconMatch = html.match(
            /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["']/i
          );
          if (iconMatch && iconMatch[1]) {
            icon = new URL(iconMatch[1], rawUrl).toString();
          }
        }
      } catch {
        // 忽略网络错误，回退到 hostname / favicon.ico
      }

      return { title: title || parsed.hostname, icon };
    } catch {
      return null;
    }
  });

  ipcMain.handle('game:launch', (_event, gameId: string, profileId: string) => {
    const config = configStore.get();
    const game = config.games.find((g) => g.id === gameId);
    if (!game) return { ok: false, error: '未找到对应的游戏配置' };
    const profile = game.profiles.find((p) => p.id === profileId) || game.profiles[0];
    if (!profile) return { ok: false, error: '未找到对应的账号实例' };

    // 记住上次使用的账号实例
    game.lastUsedProfileId = profile.id;
    configStore.save(config);

    return gameWindowManager.launch(game, profile);
  });

  ipcMain.handle('game:instances', () => gameWindowManager.getRunningInstances());
  ipcMain.handle('game:focus', (_event, windowId: number) => gameWindowManager.focus(windowId));
  ipcMain.handle('game:close', (_event, windowId: number) => gameWindowManager.close(windowId));
  ipcMain.handle('game:toggle-mute', (_event, windowId: number) =>
    gameWindowManager.toggleMute(windowId)
  );
  ipcMain.handle('game:clear-session', (_event, gameId: string, profileId: string) =>
    gameWindowManager.clearProfileSession(gameId, profileId)
  );

  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('app:open-external', async (_event, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
    }
  });
  ipcMain.handle('updater:check', () => updater.checkForUpdates());
  ipcMain.handle('updater:download', () => updater.downloadUpdate());
  ipcMain.handle('updater:install', () => {
    isQuitting = true;
    configStore?.flushSync();
    gameWindowManager?.destroyAll();
    gameWindowManager?.dispose();
    tray?.destroy();
    tray = null;
    updater.quitAndInstall();
  });
}

app.whenReady().then(() => {
  configStore = new ConfigStore();
  gameWindowManager = new GameWindowManager(configStore, (instances) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('game:instances-changed', instances);
    }
  });
  updater = new AppAutoUpdater((state) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('updater:state', state);
    }
  });

  registerIpcHandlers();
  createMainWindow();
  createTray();
  registerBossKeyShortcut();
  nativeTheme.on('updated', () => updateTitleBarOverlay());

  if (configStore.get().settings.autoCheckUpdate && app.isPackaged) {
    setTimeout(() => {
      updater.checkForUpdates().catch(() => {});
    }, 3000);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  gameWindowManager?.dispose();
});

app.on('window-all-closed', () => {
  if (!isQuitting && (tray || isBossHidden)) return;
  gameWindowManager?.dispose();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
