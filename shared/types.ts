export type LaunchMode = 'windowed' | 'borderless';
export type ThemeMode = 'system' | 'dark' | 'light';
export type CloseAction = 'ask' | 'tray' | 'exit';

export interface GameProfile {
  id: string;
  name: string;
  createdAt: number;
}

export interface GameConfig {
  id: string;
  name: string;
  url: string;
  icon?: string;
  launchMode: LaunchMode;
  width: number;
  height: number;
  userAgent?: string;
  profiles: GameProfile[];
  lastUsedProfileId?: string;
  createdAt: number;
}

export interface HotkeyConfig {
  toggleFullscreen: string;
  toggleMute: string;
  forceReload: string;
  toggleDevTools: string;
}

export interface AppSettings {
  confirmOnClose: boolean;
  autoCheckUpdate: boolean;
  theme: ThemeMode;
  closeAction: CloseAction;
  bossKey: string;
  hotkeys: HotkeyConfig;
}

export interface AppConfig {
  version: number;
  games: GameConfig[];
  settings: AppSettings;
}

export interface RunningInstance {
  windowId: number;
  gameId: string;
  gameName: string;
  profileId: string;
  profileName: string;
  isMuted: boolean;
  isFullscreen: boolean;
}

export interface UpdateState {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'not-available'
    | 'downloading'
    | 'downloaded'
    | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseDate?: string;
  releaseNotes?: string;
  progress?: number;
  error?: string;
}

export interface CloudGameHubAPI {
  getConfig: () => Promise<AppConfig>;
  saveConfig: (config: AppConfig) => Promise<AppConfig>;
  exportConfig: () => Promise<{ canceled: boolean; filePath?: string }>;
  importConfig: () => Promise<{ canceled: boolean; config?: AppConfig; error?: string }>;
  pickIconFile: () => Promise<string | null>;
  fetchFavicon: (url: string) => Promise<string | null>;
  fetchUrlMeta: (url: string) => Promise<{ title?: string; icon?: string } | null>;

  launchGame: (gameId: string, profileId: string) => Promise<{ ok: boolean; windowId?: number; error?: string }>;
  getRunningInstances: () => Promise<RunningInstance[]>;
  focusInstance: (windowId: number) => Promise<void>;
  closeInstance: (windowId: number) => Promise<void>;
  toggleMuteInstance: (windowId: number) => Promise<void>;
  clearProfileSession: (gameId: string, profileId: string) => Promise<{ ok: boolean; error?: string }>;

  getAppVersion: () => Promise<string>;
  openExternal: (url: string) => Promise<void>;
  checkForUpdates: () => Promise<void>;
  downloadUpdate: () => Promise<void>;
  quitAndInstallUpdate: () => Promise<void>;

  onInstancesChanged: (cb: (instances: RunningInstance[]) => void) => () => void;
  onUpdateState: (cb: (state: UpdateState) => void) => () => void;
}
