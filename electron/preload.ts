import { contextBridge, ipcRenderer } from 'electron';
import type { AppConfig, CloudGameHubAPI, RunningInstance, UpdateState } from '../shared/types';

const api: CloudGameHubAPI = {
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (config: AppConfig) => ipcRenderer.invoke('config:save', config),
  exportConfig: () => ipcRenderer.invoke('config:export'),
  importConfig: () => ipcRenderer.invoke('config:import'),
  pickIconFile: () => ipcRenderer.invoke('icon:pick'),
  fetchFavicon: (url: string) => ipcRenderer.invoke('icon:fetch-favicon', url),
  fetchUrlMeta: (url: string) => ipcRenderer.invoke('url:fetch-meta', url),

  launchGame: (gameId: string, profileId: string) =>
    ipcRenderer.invoke('game:launch', gameId, profileId),
  getRunningInstances: () => ipcRenderer.invoke('game:instances'),
  focusInstance: (windowId: number) => ipcRenderer.invoke('game:focus', windowId),
  closeInstance: (windowId: number) => ipcRenderer.invoke('game:close', windowId),
  toggleMuteInstance: (windowId: number) => ipcRenderer.invoke('game:toggle-mute', windowId),
  clearProfileSession: (gameId: string, profileId: string) =>
    ipcRenderer.invoke('game:clear-session', gameId, profileId),

  getAppVersion: () => ipcRenderer.invoke('app:version'),
  openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  quitAndInstallUpdate: () => ipcRenderer.invoke('updater:install'),

  onInstancesChanged: (cb: (instances: RunningInstance[]) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, instances: RunningInstance[]) => {
      cb(instances);
    };
    ipcRenderer.on('game:instances-changed', listener);
    return () => ipcRenderer.removeListener('game:instances-changed', listener);
  },

  onUpdateState: (cb: (state: UpdateState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: UpdateState) => {
      cb(state);
    };
    ipcRenderer.on('updater:state', listener);
    return () => ipcRenderer.removeListener('updater:state', listener);
  },
};

contextBridge.exposeInMainWorld('cloudGameHub', api);
