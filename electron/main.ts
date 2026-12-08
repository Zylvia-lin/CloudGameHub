import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell } from 'electron';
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
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

let mainWindow: BrowserWindow | null = null;
let configStore: ConfigStore;
let gameWindowManager: GameWindowManager;
let updater: AppAutoUpdater;

function createMainWindow(): void {
  const iconPath = app.isPackaged
    ? path.join(__dirname, '../dist/icon.png')
    : path.join(__dirname, '../public/icon.png');

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 920,
    minHeight: 600,
    title: 'CloudGame Hub',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#070b14' : '#f1f5f9',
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

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('config:get', () => configStore.get());

  ipcMain.handle('config:save', (_event, next: AppConfig) => configStore.save(next));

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
  ipcMain.handle('updater:install', () => updater.quitAndInstall());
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

app.on('window-all-closed', () => {
  gameWindowManager?.dispose();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
