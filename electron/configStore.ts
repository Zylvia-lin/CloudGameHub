import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { AppConfig, AppSettings, GameConfig } from '../shared/types';

export const DEFAULT_SETTINGS: AppSettings = {
  confirmOnClose: true,
  autoCheckUpdate: true,
  theme: 'system',
  closeAction: 'ask',
  bossKey: 'Alt+Q',
  hotkeys: {
    toggleFullscreen: 'Ctrl+Shift+F11',
    toggleMute: 'Ctrl+Shift+M',
    forceReload: 'Ctrl+Shift+R',
    toggleDevTools: 'Ctrl+Shift+D',
  },
};

export function createDefaultConfig(): AppConfig {
  const now = Date.now();
  const defaultGames: GameConfig[] = [
    {
      id: 'wutheringwaves-cloud',
      name: '云·鸣潮',
      url: 'https://mc.kurogames.com/cloud/',
      icon: 'https://mc.kurogames.com/favicon.ico',
      launchMode: 'windowed',
      width: 1600,
      height: 900,
      userAgent: '',
      profiles: [{ id: 'default', name: '默认账号', createdAt: now }],
      lastUsedProfileId: 'default',
      createdAt: now,
    },
    {
      id: 'genshin-cloud',
      name: '云·原神',
      url: 'https://ys.mihoyo.com/cloud/#/',
      icon: 'https://ys.mihoyo.com/favicon.ico',
      launchMode: 'windowed',
      width: 1600,
      height: 900,
      userAgent: '',
      profiles: [{ id: 'default', name: '默认账号', createdAt: now }],
      lastUsedProfileId: 'default',
      createdAt: now,
    },
    {
      id: 'endfield-cloud',
      name: '云·终末地',
      url: 'https://endfield.hypergryph.com/cloud',
      icon: 'https://endfield.hypergryph.com/favicon.ico',
      launchMode: 'windowed',
      width: 1600,
      height: 900,
      userAgent: '',
      profiles: [{ id: 'default', name: '默认账号', createdAt: now }],
      lastUsedProfileId: 'default',
      createdAt: now,
    },
  ];

  return {
    version: 1,
    games: defaultGames,
    settings: { ...DEFAULT_SETTINGS, hotkeys: { ...DEFAULT_SETTINGS.hotkeys } },
  };
}

export class ConfigStore {
  private filePath: string;
  private cache: AppConfig;

  constructor() {
    const userDataDir = app.getPath('userData');
    this.filePath = path.join(userDataDir, 'cloudgame-hub-config.json');
    this.cache = this.loadFromDisk();
  }

  private normalize(raw: Partial<AppConfig>): AppConfig {
    const fallback = createDefaultConfig();
    const games = Array.isArray(raw.games)
      ? raw.games
          .filter(
            (g): g is GameConfig =>
              Boolean(g) &&
              typeof g === 'object' &&
              typeof g.url === 'string' &&
              g.url.trim().length > 0
          )
          .map((g, idx) => ({
            ...g,
            id: typeof g.id === 'string' && g.id.trim() ? g.id : `game-${Date.now()}-${idx}`,
            name: typeof g.name === 'string' && g.name.trim() ? g.name : g.url,
            url: g.url.trim(),
            launchMode: g.launchMode === 'borderless' ? ('borderless' as const) : ('windowed' as const),
            width: Number(g.width) > 320 ? Number(g.width) : 1600,
            height: Number(g.height) > 240 ? Number(g.height) : 900,
            profiles:
              Array.isArray(g.profiles) && g.profiles.length > 0
                ? g.profiles
                : [{ id: 'default', name: '默认账号', createdAt: Date.now() }],
          }))
      : fallback.games;

    const settings: AppSettings = {
      confirmOnClose:
        typeof raw.settings?.confirmOnClose === 'boolean'
          ? raw.settings.confirmOnClose
          : DEFAULT_SETTINGS.confirmOnClose,
      autoCheckUpdate:
        typeof raw.settings?.autoCheckUpdate === 'boolean'
          ? raw.settings.autoCheckUpdate
          : DEFAULT_SETTINGS.autoCheckUpdate,
      theme:
        raw.settings?.theme === 'dark' ||
        raw.settings?.theme === 'light' ||
        raw.settings?.theme === 'system'
          ? raw.settings.theme
          : DEFAULT_SETTINGS.theme,
      closeAction:
        raw.settings?.closeAction === 'ask' ||
        raw.settings?.closeAction === 'tray' ||
        raw.settings?.closeAction === 'exit'
          ? raw.settings.closeAction
          : DEFAULT_SETTINGS.closeAction,
      bossKey:
        typeof raw.settings?.bossKey === 'string'
          ? raw.settings.bossKey
          : DEFAULT_SETTINGS.bossKey,
      hotkeys: {
        toggleFullscreen:
          raw.settings?.hotkeys?.toggleFullscreen || DEFAULT_SETTINGS.hotkeys.toggleFullscreen,
        toggleMute:
          raw.settings?.hotkeys?.toggleMute || DEFAULT_SETTINGS.hotkeys.toggleMute,
        forceReload:
          raw.settings?.hotkeys?.forceReload || DEFAULT_SETTINGS.hotkeys.forceReload,
        toggleDevTools:
          raw.settings?.hotkeys?.toggleDevTools || DEFAULT_SETTINGS.hotkeys.toggleDevTools,
      },
    };

    return {
      version: 1,
      games,
      settings,
    };
  }

  private loadFromDisk(): AppConfig {
    try {
      if (fs.existsSync(this.filePath)) {
        const text = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(text) as Partial<AppConfig>;
        return this.normalize(parsed);
      }
    } catch {
      // Fallback to default config if corrupted
    }
    const def = createDefaultConfig();
    this.writeToDisk(def);
    return def;
  }

  private writeQueue: Promise<void> = Promise.resolve();

  private writeToDisk(config: AppConfig): void {
    const dir = path.dirname(this.filePath);
    const payload = JSON.stringify(config, null, 2);
    this.writeQueue = this.writeQueue
      .then(async () => {
        await fs.promises.mkdir(dir, { recursive: true });
        await fs.promises.writeFile(this.filePath, payload, 'utf-8');
      })
      .catch(() => {});
  }

  get(): AppConfig {
    return this.cache;
  }

  save(next: AppConfig): AppConfig {
    this.cache = this.normalize(next);
    this.writeToDisk(this.cache);
    return this.cache;
  }

  flushSync(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.cache, null, 2), 'utf-8');
    } catch {
      // 忽略退出时的写盘异常
    }
  }

  exportToFile(targetPath: string): void {
    fs.writeFileSync(targetPath, JSON.stringify(this.cache, null, 2), 'utf-8');
  }

  importFromFile(sourcePath: string): AppConfig {
    const text = fs.readFileSync(sourcePath, 'utf-8');
    const parsed = JSON.parse(text) as Partial<AppConfig>;
    return this.save(parsed as AppConfig);
  }
}
