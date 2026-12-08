import { BrowserWindow, dialog, powerSaveBlocker, session } from 'electron';
import type { GameConfig, GameProfile, RunningInstance } from '../shared/types';
import type { ConfigStore } from './configStore';
import { attachGameInputGuard } from './inputGuard';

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

  private configureSession(partition: string): Electron.Session {
    const ses = session.fromPartition(partition);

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
      const ses = this.configureSession(partition);

      const isBorderless = game.launchMode === 'borderless';
      const title = `${game.name} - ${profile.name}`;

      const win = new BrowserWindow({
        width: game.width || 1600,
        height: game.height || 900,
        minWidth: 800,
        minHeight: 450,
        title,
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

      // 关闭防误触二次确认
      let forceClosing = false;
      win.on('close', (event) => {
        if (forceClosing) return;
        const { confirmOnClose } = this.configStore.get().settings;
        if (!confirmOnClose) return;

        event.preventDefault();
        const choice = dialog.showMessageBoxSync(win, {
          type: 'question',
          buttons: ['取消', '确认关闭'],
          defaultId: 0,
          cancelId: 0,
          title: '关闭游戏确认',
          message: `确定要关闭「${title}」吗？`,
          detail: '关闭窗口可能会中断当前云游戏连接。可在设置中关闭此提示。',
        });
        if (choice === 1) {
          forceClosing = true;
          win.close();
        }
      });

      win.on('closed', () => {
        this.windows.delete(windowId);
        this.updatePowerSaveBlocker();
        this.notifyChange();
      });

      const loadOptions = game.userAgent?.trim()
        ? { userAgent: game.userAgent.trim() }
        : undefined;
      win.loadURL(game.url, loadOptions);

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

  dispose(): void {
    if (this.powerBlockerId !== null && powerSaveBlocker.isStarted(this.powerBlockerId)) {
      powerSaveBlocker.stop(this.powerBlockerId);
      this.powerBlockerId = null;
    }
  }
}
