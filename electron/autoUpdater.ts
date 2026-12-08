import { app } from 'electron';
import { autoUpdater, type UpdateInfo } from 'electron-updater';
import type { UpdateState } from '../shared/types';

function formatReleaseNotes(notes: UpdateInfo['releaseNotes']): string {
  if (!notes) return '';
  if (typeof notes === 'string') return notes;
  if (Array.isArray(notes)) {
    return notes
      .map((item) => {
        if (typeof item === 'string') return item;
        return item.note ? `### ${item.version}\n${item.note}` : '';
      })
      .filter(Boolean)
      .join('\n\n');
  }
  return '';
}

export class AppAutoUpdater {
  private onStateChange: (state: UpdateState) => void;
  private state: UpdateState;

  constructor(onStateChange: (state: UpdateState) => void) {
    this.onStateChange = onStateChange;
    this.state = {
      status: 'idle',
      currentVersion: app.getVersion(),
    };

    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      this.emit({ status: 'checking', error: undefined });
    });

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      this.emit({
        status: 'available',
        latestVersion: info.version,
        releaseDate: info.releaseDate,
        releaseNotes: formatReleaseNotes(info.releaseNotes),
        error: undefined,
      });
    });

    autoUpdater.on('update-not-available', (info: UpdateInfo) => {
      this.emit({
        status: 'not-available',
        latestVersion: info.version,
        error: undefined,
      });
    });

    autoUpdater.on('download-progress', (progressObj) => {
      this.emit({
        status: 'downloading',
        progress: Math.round(progressObj.percent),
      });
    });

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      this.emit({
        status: 'downloaded',
        latestVersion: info.version,
        releaseDate: info.releaseDate,
        releaseNotes: formatReleaseNotes(info.releaseNotes),
        progress: 100,
      });
    });

    autoUpdater.on('error', (err) => {
      this.emit({
        status: 'error',
        error: err ? err.message : '检查更新失败',
      });
    });
  }

  private emit(patch: Partial<UpdateState>): void {
    this.state = { ...this.state, ...patch };
    this.onStateChange(this.state);
  }

  async checkForUpdates(): Promise<void> {
    if (!app.isPackaged) {
      this.emit({
        status: 'not-available',
        latestVersion: app.getVersion(),
        releaseNotes: '开发模式下跳过自动更新检查。打包后的正式版将自动连接 GitHub Releases。',
      });
      return;
    }
    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      this.emit({
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async downloadUpdate(): Promise<void> {
    if (!app.isPackaged) return;
    await autoUpdater.downloadUpdate();
  }

  quitAndInstall(): void {
    if (!app.isPackaged) return;
    autoUpdater.quitAndInstall();
  }
}
