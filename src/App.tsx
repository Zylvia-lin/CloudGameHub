import { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  Gamepad2,
  Monitor,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppConfig,
  AppSettings,
  GameConfig,
  GameProfile,
  RunningInstance,
  ThemeMode,
  UpdateState,
} from '../shared/types';
import { GameModal } from './components/GameModal';
import { ProfileModal } from './components/ProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { UpdateModal } from './components/UpdateModal';

export default function App() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [instances, setInstances] = useState<RunningInstance[]>([]);
  const [selectedProfiles, setSelectedProfiles] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [editingGame, setEditingGame] = useState<GameConfig | null | undefined>(undefined);
  const [profileGameId, setProfileGameId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);

  const [updateState, setUpdateState] = useState<UpdateState>({
    status: 'idle',
    currentVersion: '1.0.0',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  useEffect(() => {
    window.cloudGameHub.getConfig().then((cfg) => {
      setConfig(cfg);
      const map: Record<string, string> = {};
      for (const g of cfg.games) {
        map[g.id] = g.lastUsedProfileId || g.profiles[0]?.id || 'default';
      }
      setSelectedProfiles(map);
    });

    window.cloudGameHub.getRunningInstances().then(setInstances);
    window.cloudGameHub.getAppVersion().then((ver) => {
      setUpdateState((prev) => ({ ...prev, currentVersion: ver }));
    });

    const unsubInstances = window.cloudGameHub.onInstancesChanged(setInstances);
    const unsubUpdate = window.cloudGameHub.onUpdateState((next) => {
      setUpdateState(next);
      if (next.status === 'available' || next.status === 'downloaded') {
        setShowUpdate(true);
      }
    });

    return () => {
      unsubInstances();
      unsubUpdate();
    };
  }, []);

  // 应用界面配色主题（默认跟随系统）
  useEffect(() => {
    const mode: ThemeMode = config?.settings.theme ?? 'system';
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolved = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;
      document.documentElement.setAttribute('data-theme', resolved);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [config?.settings.theme]);

  const cycleTheme = async () => {
    if (!config) return;
    const order: ThemeMode[] = ['system', 'dark', 'light'];
    const current = config.settings.theme ?? 'system';
    const nextTheme = order[(order.indexOf(current) + 1) % order.length];
    await persistConfig({
      ...config,
      settings: { ...config.settings, theme: nextTheme },
    });
    const labels: Record<ThemeMode, string> = {
      system: '跟随系统',
      dark: '暗黑模式',
      light: '浅色模式',
    };
    showToast(`已切换配色：${labels[nextTheme]}`);
  };

  const persistConfig = async (next: AppConfig) => {
    const saved = await window.cloudGameHub.saveConfig(next);
    setConfig(saved);
  };

  const filteredGames = useMemo(() => {
    if (!config) return [];
    const q = search.trim().toLowerCase();
    if (!q) return config.games;
    return config.games.filter(
      (g) => g.name.toLowerCase().includes(q) || g.url.toLowerCase().includes(q)
    );
  }, [config, search]);

  const handleSaveGame = async (game: GameConfig) => {
    if (!config) return;
    const exists = config.games.some((g) => g.id === game.id);
    const games = exists
      ? config.games.map((g) => (g.id === game.id ? game : g))
      : [...config.games, game];

    await persistConfig({ ...config, games });
    setSelectedProfiles((prev) => ({
      ...prev,
      [game.id]: prev[game.id] || game.profiles[0]?.id || 'default',
    }));
    setEditingGame(undefined);
    showToast(exists ? `已更新「${game.name}」` : `已添加「${game.name}」`);
  };

  const handleDeleteGame = async (game: GameConfig) => {
    if (!config) return;
    if (!window.confirm(`确定要从游戏库删除「${game.name}」吗？`)) return;
    const games = config.games.filter((g) => g.id !== game.id);
    await persistConfig({ ...config, games });
    showToast(`已删除「${game.name}」`);
  };

  const handleUpdateProfiles = async (gameId: string, profiles: GameProfile[]) => {
    if (!config) return;
    const games = config.games.map((g) =>
      g.id === gameId
        ? {
            ...g,
            profiles,
            lastUsedProfileId: profiles.some((p) => p.id === g.lastUsedProfileId)
              ? g.lastUsedProfileId
              : profiles[0]?.id,
          }
        : g
    );
    await persistConfig({ ...config, games });
    setSelectedProfiles((prev) => ({
      ...prev,
      [gameId]: profiles.some((p) => p.id === prev[gameId])
        ? prev[gameId]
        : profiles[0]?.id || 'default',
    }));
  };

  const handleLaunch = async (gameId: string, profileId?: string) => {
    if (!config) return;
    const game = config.games.find((g) => g.id === gameId);
    if (!game) return;
    const targetProfileId = profileId || selectedProfiles[gameId] || game.profiles[0]?.id;
    const res = await window.cloudGameHub.launchGame(gameId, targetProfileId);
    if (!res.ok) {
      showToast(`启动失败：${res.error}`);
    }
  };

  const handleClearSession = async (gameId: string, profileId: string, profileName: string) => {
    if (!window.confirm(`确定清理账号「${profileName}」的缓存与登录态吗？清理后需要重新登录。`)) {
      return;
    }
    const res = await window.cloudGameHub.clearProfileSession(gameId, profileId);
    if (res.ok) {
      showToast(`已清理「${profileName}」的缓存与登录态`);
    } else {
      showToast(`清理失败：${res.error}`);
    }
  };

  const handleSaveSettings = async (settings: AppSettings) => {
    if (!config) return;
    await persistConfig({ ...config, settings });
    setShowSettings(false);
    showToast('设置已保存');
  };

  const handleExport = async () => {
    const res = await window.cloudGameHub.exportConfig();
    if (!res.canceled) {
      showToast('配置已导出');
    }
  };

  const handleImport = async () => {
    const res = await window.cloudGameHub.importConfig();
    if (res.canceled) return;
    if (res.error) {
      showToast(`导入失败：${res.error}`);
    } else if (res.config) {
      setConfig(res.config);
      showToast('配置已导入并生效');
    }
  };

  const profileGame = useMemo(
    () => config?.games.find((g) => g.id === profileGameId) ?? null,
    [config, profileGameId]
  );

  const hasUpdate = updateState.status === 'available' || updateState.status === 'downloaded';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <img src="./icon.png" alt="CloudGame Hub" />
          </div>
          <div>
            <div className="brand-title">CloudGame Hub</div>
            <div className="brand-sub">通用网页云游戏桌面客户端 · v{updateState.currentVersion}</div>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="search-box">
            <Search size={15} />
            <input
              className="search-input"
              placeholder="搜索云游戏..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            className="btn"
            onClick={cycleTheme}
            title="切换配色（跟随系统 / 暗黑 / 浅色）"
          >
            {config?.settings.theme === 'light' ? (
              <Sun size={15} />
            ) : config?.settings.theme === 'dark' ? (
              <Moon size={15} />
            ) : (
              <Monitor size={15} />
            )}
            {config?.settings.theme === 'light'
              ? '浅色'
              : config?.settings.theme === 'dark'
              ? '暗黑'
              : '跟随系统'}
          </button>

          <button
            className="btn"
            onClick={() => {
              setShowUpdate(true);
              if (updateState.status === 'idle') {
                window.cloudGameHub.checkForUpdates();
              }
            }}
          >
            <RefreshCw size={15} />
            {hasUpdate ? '发现新版本' : '检查更新'}
            {hasUpdate && <span className="badge-dot" />}
          </button>

          <button className="btn" onClick={() => setShowSettings(true)}>
            <Settings size={15} />
            设置
          </button>

          <button className="btn btn-primary" onClick={() => setEditingGame(null)}>
            <Plus size={15} />
            添加游戏
          </button>
        </div>
      </header>

      <main className="main-content">
        {instances.length > 0 && (
          <section className="instances-bar">
            <div className="instances-header">
              <span className="badge-dot" />
              运行中的游戏实例（{instances.length}）· 已自动开启防休眠保护
            </div>
            <div className="instances-list">
              {instances.map((inst) => (
                <div className="instance-pill" key={inst.windowId}>
                  <span className="instance-pill-title">{inst.gameName}</span>
                  <span className="instance-pill-profile">· {inst.profileName}</span>
                  <button
                    className="btn btn-ghost btn-sm"
                    title="切换到该窗口"
                    onClick={() => window.cloudGameHub.focusInstance(inst.windowId)}
                  >
                    <Monitor size={13} />
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    title={inst.isMuted ? '取消静音' : '静音'}
                    onClick={() => window.cloudGameHub.toggleMuteInstance(inst.windowId)}
                  >
                    {inst.isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    title="关闭实例"
                    onClick={() => window.cloudGameHub.closeInstance(inst.windowId)}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {filteredGames.length === 0 ? (
          <div className="empty-state">
            <Gamepad2 size={44} style={{ opacity: 0.45 }} />
            <h3>暂无云游戏</h3>
            <p>点击右上角「添加游戏」即可配置你的第一个网页云游戏。</p>
          </div>
        ) : (
          <div className="games-grid">
            {filteredGames.map((game) => {
              const currentProfileId =
                selectedProfiles[game.id] || game.profiles[0]?.id || 'default';
              return (
                <div className="game-card" key={game.id}>
                  <div className="game-card-top">
                    <div className="game-icon">
                      {game.icon ? (
                        <img
                          src={game.icon}
                          alt={game.name}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <Gamepad2 size={24} />
                      )}
                    </div>
                    <div className="game-meta">
                      <div className="game-name">{game.name}</div>
                      <div className="game-url" title={game.url}>
                        {game.url}
                      </div>
                      <div className="game-tags">
                        <span className="tag tag-accent">
                          {game.launchMode === 'borderless'
                            ? '无边框全屏'
                            : `${game.width}×${game.height}`}
                        </span>
                        <span className="tag">{game.profiles.length} 个账号实例</span>
                      </div>
                    </div>
                  </div>

                  <div className="game-card-controls">
                    <select
                      className="select-input"
                      value={currentProfileId}
                      onChange={(e) =>
                        setSelectedProfiles((prev) => ({
                          ...prev,
                          [game.id]: e.target.value,
                        }))
                      }
                    >
                      {game.profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn btn-primary"
                      onClick={() => handleLaunch(game.id, currentProfileId)}
                    >
                      <Play size={14} />
                      启动
                    </button>
                  </div>

                  <div className="game-card-footer">
                    <button
                      className="btn btn-sm"
                      onClick={() => setProfileGameId(game.id)}
                    >
                      <Users size={13} />
                      多开 / 账号管理
                    </button>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        title="编辑游戏"
                        onClick={() => setEditingGame(game)}
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        title="删除游戏"
                        onClick={() => handleDeleteGame(game)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {editingGame !== undefined && (
        <GameModal
          initial={editingGame}
          onClose={() => setEditingGame(undefined)}
          onSave={handleSaveGame}
        />
      )}

      {profileGame && (
        <ProfileModal
          game={profileGame}
          onClose={() => setProfileGameId(null)}
          onUpdateProfiles={handleUpdateProfiles}
          onLaunch={(gId, pId) => handleLaunch(gId, pId)}
          onClearSession={handleClearSession}
        />
      )}

      {showSettings && config && (
        <SettingsModal
          settings={config.settings}
          onClose={() => setShowSettings(false)}
          onSave={handleSaveSettings}
          onExport={handleExport}
          onImport={handleImport}
        />
      )}

      {showUpdate && (
        <UpdateModal
          state={updateState}
          onClose={() => setShowUpdate(false)}
          onCheck={() => window.cloudGameHub.checkForUpdates()}
          onDownload={() => window.cloudGameHub.downloadUpdate()}
          onInstall={() => window.cloudGameHub.quitAndInstallUpdate()}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
