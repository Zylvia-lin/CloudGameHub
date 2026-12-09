import { app, BrowserWindow, nativeTheme, powerSaveBlocker, session } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { GameConfig, GameProfile, RunningInstance } from '../shared/types';
import type { ConfigStore } from './configStore';
import { attachGameInputGuard } from './inputGuard';

function getCleanChromeUserAgent(): string {
  const raw = session.defaultSession.getUserAgent();
  const cleaned = raw
    .replace(/\s+Electron\/[\d.]+/gi, '')
    .replace(/\s+cloudgame-hub\/[\d.]+/gi, '')
    .replace(/\s+CloudGame\s*Hub\/[\d.]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showThemedCloseConfirm(
  parent: BrowserWindow,
  gameTitle: string,
  isDark: boolean
): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (confirmed: boolean) => {
      if (settled) return;
      settled = true;
      resolve(confirmed);
    };

    const confirmWin = new BrowserWindow({
      parent,
      modal: true,
      width: 400,
      height: 210,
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

    const bg = isDark ? '#0f172a' : '#ffffff';
    const border = isDark ? '#334155' : '#cbd5e1';
    const textPrimary = isDark ? '#f8fafc' : '#0f172a';
    const textMuted = isDark ? '#94a3b8' : '#475569';
    const btnCancelBg = isDark ? '#1e293b' : '#f1f5f9';
    const btnCancelHover = isDark ? '#334155' : '#e2e8f0';
    const btnCancelText = isDark ? '#f8fafc' : '#0f172a';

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
    box-shadow: 0 18px 44px rgba(0, 0, 0, ${isDark ? '0.6' : '0.2'});
    color: ${textPrimary};
  }
  .title {
    font-size: 16px;
    font-weight: 700;
    margin-bottom: 8px;
  }
  .desc {
    font-size: 13px;
    line-height: 1.6;
    color: ${textMuted};
    margin-bottom: 20px;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }
  button {
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    padding: 8px 16px;
    border-radius: 8px;
    border: 1px solid transparent;
    cursor: pointer;
    transition: background 0.15s;
  }
  .cancel {
    background: ${btnCancelBg};
    color: ${btnCancelText};
    border-color: ${border};
  }
  .cancel:hover { background: ${btnCancelHover}; }
  .confirm {
    background: #ef4444;
    color: #ffffff;
  }
  .confirm:hover { background: #dc2626; }
</style>
</head>
<body>
  <div class="card">
    <div class="title">关闭游戏确认</div>
    <div class="desc">确定要关闭「${escapeHtml(gameTitle)}」吗？关闭窗口可能会中断当前云游戏连接（可在设置中关闭此提示）。</div>
    <div class="actions">
      <button class="cancel" id="cancelBtn">取消</button>
      <button class="confirm" id="confirmBtn">确认关闭</button>
    </div>
  </div>
  <script>
    document.getElementById('cancelBtn').addEventListener('click', () => {
      document.title = 'CLOUDGAME_CANCEL';
    });
    document.getElementById('confirmBtn').addEventListener('click', () => {
      document.title = 'CLOUDGAME_CONFIRM';
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.title = 'CLOUDGAME_CANCEL';
      if (e.key === 'Enter') document.title = 'CLOUDGAME_CONFIRM';
    });
  </script>
</body>
</html>`;

    confirmWin.on('page-title-updated', (_e, title) => {
      if (title === 'CLOUDGAME_CONFIRM') {
        if (!confirmWin.isDestroyed()) confirmWin.close();
        finish(true);
      } else if (title === 'CLOUDGAME_CANCEL') {
        if (!confirmWin.isDestroyed()) confirmWin.close();
        finish(false);
      }
    });

    confirmWin.on('closed', () => finish(false));
    confirmWin.once('ready-to-show', () => {
      if (!confirmWin.isDestroyed()) confirmWin.show();
    });

    confirmWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  });
}

interface ManagedWindow {
  win: BrowserWindow;
  gameId: string;
  gameName: string;
  profileId: string;
  profileName: string;
}

const ALLOWED_PERMISSIONS = new Set([
  'pointerLock',
  'fullscreen',
  'media',
  'mediaKeySystem',
  'audioCapture',
  'clipboard-read',
  'clipboard-sanitized-write',
  'hid',
  'notifications',
  'window-management',
  'speaker-selection',
]);

export class GameWindowManager {
  private windows = new Map<number, ManagedWindow>();
  private bossHiddenMuteState = new Map<number, boolean>();
  private powerBlockerId: number | null = null;
  private configStore: ConfigStore;
  private onChange: (instances: RunningInstance[]) => void;

  constructor(configStore: ConfigStore, onChange: (instances: RunningInstance[]) => void) {
    this.configStore = configStore;
    this.onChange = onChange;
  }

  private getPartition(gameId: string, profileId: string): string {
    return `persist:${gameId}_${profileId}`;
  }

  private configureSession(partition: string, userAgent: string): Electron.Session {
    const ses = session.fromPartition(partition);

    // 伪装为标准 Chrome UA，避免云游戏页面检测到 Electron 弹出“浏览器版本不兼容”提示
    ses.setUserAgent(userAgent);

    // 清理 Sec-CH-UA 请求头中的 Electron 标识
    const chromeMatch = userAgent.match(/Chrome\/(\d+)/);
    const chromeMajor = chromeMatch ? chromeMatch[1] : '134';
    ses.webRequest.onBeforeSendHeaders((details, callback) => {
      const headers = { ...details.requestHeaders };
      headers['User-Agent'] = userAgent;
      if (headers['Sec-CH-UA'] || headers['sec-ch-ua']) {
        const cleanChUa = `"Chromium";v="${chromeMajor}", "Not:A-Brand";v="24", "Google Chrome";v="${chromeMajor}"`;
        delete headers['sec-ch-ua'];
        headers['Sec-CH-UA'] = cleanChUa;
      }
      callback({ requestHeaders: headers });
    });

    ses.setPermissionRequestHandler((_webContents, permission, callback) => {
      callback(ALLOWED_PERMISSIONS.has(permission));
    });

    ses.setPermissionCheckHandler((_webContents, permission) => {
      return ALLOWED_PERMISSIONS.has(permission);
    });

    return ses;
  }

  private updatePowerSaveBlocker(): void {
    if (this.windows.size > 0 && this.powerBlockerId === null) {
      this.powerBlockerId = powerSaveBlocker.start('prevent-display-sleep');
    } else if (this.windows.size === 0 && this.powerBlockerId !== null) {
      if (powerSaveBlocker.isStarted(this.powerBlockerId)) {
        powerSaveBlocker.stop(this.powerBlockerId);
      }
      this.powerBlockerId = null;
    }
  }

  private notifyChange(): void {
    this.onChange(this.getRunningInstances());
  }

  getRunningInstances(): RunningInstance[] {
    const list: RunningInstance[] = [];
    for (const [windowId, item] of this.windows.entries()) {
      if (item.win.isDestroyed()) continue;
      list.push({
        windowId,
        gameId: item.gameId,
        gameName: item.gameName,
        profileId: item.profileId,
        profileName: item.profileName,
        isMuted: item.win.webContents.isAudioMuted(),
        isFullscreen: item.win.isFullScreen(),
      });
    }
    return list;
  }

  launch(game: GameConfig, profile: GameProfile): { ok: boolean; windowId?: number; error?: string } {
    try {
      const partition = this.getPartition(game.id, profile.id);
      const effectiveUA = game.userAgent?.trim() || getCleanChromeUserAgent();
      const ses = this.configureSession(partition, effectiveUA);

      const isBorderless = game.launchMode === 'borderless';
      const title = `${game.name} - ${profile.name}`;
      const iconPath = app.isPackaged
        ? path.join(__dirname, '../dist/icon.png')
        : path.join(__dirname, '../public/icon.png');

      const win = new BrowserWindow({
        width: game.width || 1600,
        height: game.height || 900,
        minWidth: 800,
        minHeight: 450,
        title,
        icon: fs.existsSync(iconPath) ? iconPath : undefined,
        backgroundColor: '#000000',
        autoHideMenuBar: true,
        fullscreen: isBorderless,
        webPreferences: {
          session: ses,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          backgroundThrottling: false,
          autoplayPolicy: 'no-user-gesture-required',
        },
      });

      // 保持窗口标题始终显示游戏名与实例名，防止网页 document.title 覆盖
      win.on('page-title-updated', (event) => {
        event.preventDefault();
        if (!win.isDestroyed()) {
          win.setTitle(title);
        }
      });

      // 忽略云游戏网页自身的 beforeunload 拦截，避免关闭窗口（或二次确认后）仍无法关闭
      win.webContents.on('will-prevent-unload', (event) => {
        event.preventDefault();
      });

      const windowId = win.id;
      this.windows.set(windowId, {
        win,
        gameId: game.id,
        gameName: game.name,
        profileId: profile.id,
        profileName: profile.name,
      });

      this.updatePowerSaveBlocker();

      attachGameInputGuard(win, {
        getHotkeys: () => this.configStore.get().settings.hotkeys,
        onToggleFullscreen: () => {
          if (!win.isDestroyed()) {
            win.setFullScreen(!win.isFullScreen());
            this.notifyChange();
          }
        },
        onToggleMute: () => {
          if (!win.isDestroyed()) {
            const muted = win.webContents.isAudioMuted();
            win.webContents.setAudioMuted(!muted);
            this.notifyChange();
          }
        },
        onForceReload: () => {
          if (!win.isDestroyed()) {
            win.webContents.reloadIgnoringCache();
          }
        },
        onToggleDevTools: () => {
          if (!win.isDestroyed()) {
            if (win.webContents.isDevToolsOpened()) {
              win.webContents.closeDevTools();
            } else {
              win.webContents.openDevTools({ mode: 'detach' });
            }
          }
        },
      });

      win.on('enter-full-screen', () => this.notifyChange());
      win.on('leave-full-screen', () => this.notifyChange());

      // 关闭防误触二次确认（使用与客户端配色一致的自定义弹窗）
      let forceClosing = false;
      let confirmingClose = false;
      win.on('close', (event) => {
        if (forceClosing) return;
        const { confirmOnClose, theme } = this.configStore.get().settings;
        if (!confirmOnClose) return;

        event.preventDefault();
        if (confirmingClose) return;
        confirmingClose = true;

        const isDark =
          theme === 'dark' || (theme === 'system' && nativeTheme.shouldUseDarkColors);

        showThemedCloseConfirm(win, title, isDark).then((confirmed) => {
          confirmingClose = false;
          if (confirmed && !win.isDestroyed()) {
            forceClosing = true;
            win.destroy();
          }
        });
      });

      win.on('closed', () => {
        this.windows.delete(windowId);
        this.updatePowerSaveBlocker();
        this.notifyChange();
      });

      win.loadURL(game.url, { userAgent: effectiveUA });

      this.notifyChange();
      return { ok: true, windowId };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  focus(windowId: number): void {
    const item = this.windows.get(windowId);
    if (!item || item.win.isDestroyed()) return;
    if (item.win.isMinimized()) item.win.restore();
    item.win.focus();
  }

  close(windowId: number): void {
    const item = this.windows.get(windowId);
    if (!item || item.win.isDestroyed()) return;
    if (item.win.isMinimized()) item.win.restore();
    item.win.focus();
    item.win.close();
  }

  toggleMute(windowId: number): void {
    const item = this.windows.get(windowId);
    if (!item || item.win.isDestroyed()) return;
    const muted = item.win.webContents.isAudioMuted();
    item.win.webContents.setAudioMuted(!muted);
    this.notifyChange();
  }

  async clearProfileSession(gameId: string, profileId: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const partition = this.getPartition(gameId, profileId);
      const ses = session.fromPartition(partition);
      await ses.clearStorageData();
      await ses.clearCache();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  hideAllForBossKey(): void {
    this.bossHiddenMuteState.clear();
    for (const [windowId, item] of this.windows.entries()) {
      if (item.win.isDestroyed()) continue;
      this.bossHiddenMuteState.set(windowId, item.win.webContents.isAudioMuted());
      item.win.webContents.setAudioMuted(true);
      item.win.hide();
    }
    this.notifyChange();
  }

  restoreAllFromBossKey(): void {
    for (const [windowId, item] of this.windows.entries()) {
      if (item.win.isDestroyed()) continue;
      const prevMuted = this.bossHiddenMuteState.get(windowId);
      if (typeof prevMuted === 'boolean') {
        item.win.webContents.setAudioMuted(prevMuted);
      }
      item.win.show();
    }
    this.bossHiddenMuteState.clear();
    this.notifyChange();
  }

  destroyAll(): void {
    for (const item of this.windows.values()) {
      if (!item.win.isDestroyed()) {
        item.win.destroy();
      }
    }
    this.windows.clear();
    this.updatePowerSaveBlocker();
  }

  dispose(): void {
    if (this.powerBlockerId !== null && powerSaveBlocker.isStarted(this.powerBlockerId)) {
      powerSaveBlocker.stop(this.powerBlockerId);
      this.powerBlockerId = null;
    }
  }
}
