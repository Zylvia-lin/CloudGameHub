import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  Edit3,
  Gamepad2,
  Monitor,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Star,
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
import {
  ISSUES_URL,
  PRESET_CLOUD_GAMES,
  REPO_URL,
  type PresetCloudGame,
} from './data/presetCloudGames';
import { GameModal } from './components/GameModal';
import { ProfileModal } from './components/ProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { UpdateModal } from './components/UpdateModal';

export default function App() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [instances, setInstances] = useState<RunningInstance[]>([]);
  const [selectedProfiles, setSelectedProfiles] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'mine' | 'library'>('mine');
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => void;
  } | null>(null);

  const [editingGame, setEditingGame] = useState<GameConfig | null | undefined>(undefined);
  const [profileGameId, setProfileGameId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [draggedGameId, setDraggedGameId] = useState<string | null>(null);
  const [dragOverGameId, setDragOverGameId] = useState<string | null>(null);

  const [updateState, setUpdateState] = useState<UpdateState>({
    status: 'idle',
    currentVersion: '0.1.0',
  });

  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string, duration = 2800) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, duration);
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
    setConfig(next);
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

  // 游戏库标签页：展示全部内置官方云游戏（支持顶部搜索框过滤）
  const libraryPresets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return PRESET_CLOUD_GAMES;
    return PRESET_CLOUD_GAMES.filter(
      (preset) =>
        preset.name.toLowerCase().includes(q) ||
        preset.publisher.toLowerCase().includes(q) ||
        preset.url.toLowerCase().includes(q) ||
        preset.keywords.some((kw) => kw.toLowerCase().includes(q))
    );
  }, [search]);

  const isPresetAdded = (preset: PresetCloudGame) => {
    if (!config) return false;
    const normalizedUrl = preset.url.replace(/\/+$/, '').toLowerCase();
    return config.games.some(
      (g) =>
        g.url.replace(/\/+$/, '').toLowerCase() === normalizedUrl ||
        g.name.toLowerCase() === preset.name.toLowerCase()
    );
  };

  // 搜索时匹配内置官方云游戏目录（排除已添加到主界面的游戏）
  const matchedPresets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !config) return [];
    const existingUrls = new Set(config.games.map((g) => g.url.replace(/\/+$/, '').toLowerCase()));
    const existingNames = new Set(config.games.map((g) => g.name.toLowerCase()));

    return PRESET_CLOUD_GAMES.filter((preset) => {
      const normalizedUrl = preset.url.replace(/\/+$/, '').toLowerCase();
      if (existingUrls.has(normalizedUrl) || existingNames.has(preset.name.toLowerCase())) {
        return false;
      }
      return (
        preset.name.toLowerCase().includes(q) ||
        preset.publisher.toLowerCase().includes(q) ||
        preset.url.toLowerCase().includes(q) ||
        preset.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [config, search]);

  const handleAddPreset = async (preset: PresetCloudGame) => {
    if (!config) return;
    let resolvedName = preset.name;
    let resolvedIcon = preset.icon;
    try {
      const meta = await window.cloudGameHub.fetchUrlMeta(preset.url);
      const hostname = new URL(preset.url).hostname;
      if (meta?.title && meta.title.trim() && meta.title.trim() !== hostname) {
        resolvedName = meta.title.trim();
      }
      if (meta?.icon) {
        resolvedIcon = meta.icon;
      }
    } catch {
      // 网络不可达时回退到预设名称与图标
    }

    const now = Date.now();
    const newGame: GameConfig = {
      id: `${preset.id}-${now}`,
      name: resolvedName,
      url: preset.url,
      icon: resolvedIcon,
      launchMode: 'windowed',
      width: 1600,
      height: 900,
      profiles: [{ id: 'default', name: '默认账号', createdAt: now }],
      lastUsedProfileId: 'default',
      createdAt: now,
    };
    await persistConfig({ ...config, games: [...config.games, newGame] });
    setSelectedProfiles((prev) => ({ ...prev, [newGame.id]: 'default' }));
    showToast(`已将「${resolvedName}」添加到主界面`);
  };

  const handleReorderGames = async (sourceId: string, targetId: string) => {
    if (!config || sourceId === targetId) return;
    const list = [...config.games];
    const fromIdx = list.findIndex((g) => g.id === sourceId);
    const toIdx = list.findIndex((g) => g.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    await persistConfig({ ...config, games: list });
  };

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

  const handleDeleteGame = (game: GameConfig) => {
    if (!config) return;
    setConfirmDialog({
      title: '删除游戏确认',
      message: `确定要从游戏库删除「${game.name}」吗？`,
      confirmText: '确认删除',
      onConfirm: () => {
        const games = config.games.filter((g) => g.id !== game.id);
        setConfirmDialog(null);
        showToast(`已删除「${game.name}」`, 10000);
        void persistConfig({ ...config, games });
      },
    });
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

  const handleClearSession = (gameId: string, profileId: string, profileName: string) => {
    setConfirmDialog({
      title: '清理账号缓存确认',
      message: `确定清理账号「${profileName}」的缓存与登录态吗？清理后需要重新登录。`,
      confirmText: '确认清理',
      onConfirm: async () => {
        setConfirmDialog(null);
        const res = await window.cloudGameHub.clearProfileSession(gameId, profileId);
        if (res.ok) {
          showToast(`已清理「${profileName}」的缓存与登录态`);
        } else {
          showToast(`清理失败：${res.error}`);
        }
      },
    });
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
      const map: Record<string, string> = {};
      for (const g of res.config.games) {
        map[g.id] = g.lastUsedProfileId || g.profiles[0]?.id || 'default';
      }
      setSelectedProfiles(map);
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
      <div className="window-titlebar">
        <div className="window-titlebar-brand">
          <img src="./icon.png" alt="CloudGame Hub" className="window-titlebar-icon" />
          <span className="window-titlebar-title">CloudGame Hub</span>
          <span className="window-titlebar-ver">v{updateState.currentVersion}</span>
        </div>
      </div>

      <header className="topbar">
        <div className="search-box">
          <Search size={15} />
          <input
            className="search-input"
            placeholder="搜索游戏 / 官方云游戏库..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="topbar-actions">
          <button
            className="btn btn-icon"
            onClick={cycleTheme}
            title={`当前配色：${
              config?.settings.theme === 'light'
                ? '浅色模式'
                : config?.settings.theme === 'dark'
                ? '暗黑模式'
                : '跟随系统'
            }（点击切换）`}
          >
            {config?.settings.theme === 'light' ? (
              <Sun size={16} />
            ) : config?.settings.theme === 'dark' ? (
              <Moon size={16} />
            ) : (
              <Monitor size={16} />
            )}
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

        <div className="tabs-bar">
          <button
            className={`tab-btn${activeTab === 'mine' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('mine')}
          >
            我的
            <span className="tab-count">{config?.games.length ?? 0}</span>
          </button>
          <button
            className={`tab-btn${activeTab === 'library' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('library')}
          >
            游戏库
            <span className="tab-count">{PRESET_CLOUD_GAMES.length}</span>
          </button>
        </div>

        {activeTab === 'library' ? (
          libraryPresets.length === 0 ? (
            <div className="empty-state">
              <Gamepad2 size={44} style={{ opacity: 0.45 }} />
              <h3>未找到匹配的官方云游戏</h3>
              <p>可以尝试更换关键词，或点击右上角「添加游戏」手动添加任意网页云游戏。</p>
            </div>
          ) : (
            <div className="preset-grid">
              {libraryPresets.map((preset) => {
                const added = isPresetAdded(preset);
                return (
                  <div className="preset-card" key={preset.id}>
                    <div className="preset-card-info">
                      <div className="preset-icon">
                        <img
                          src={preset.icon}
                          alt={preset.name}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{preset.name}</div>
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--text-muted)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {preset.publisher} · {preset.url}
                        </div>
                      </div>
                    </div>
                    <button
                      className={`btn btn-sm${added ? '' : ' btn-primary'}`}
                      disabled={added}
                      onClick={() => handleAddPreset(preset)}
                    >
                      {added ? (
                        '已添加'
                      ) : (
                        <>
                          <Plus size={13} />
                          添加
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredGames.length === 0 && matchedPresets.length === 0 ? (
          <div className="empty-state">
            <Gamepad2 size={44} style={{ opacity: 0.45 }} />
            <h3>{search.trim() ? '未找到匹配的云游戏' : '暂无云游戏'}</h3>
            <p>
              {search.trim()
                ? '可尝试搜索「原神」「星铁」「绝区零」「鸣潮」「恋与深空」等官方云游戏，或点击右上角手动添加。'
                : '点击右上角「添加游戏」或直接在搜索框搜索官方云游戏快速添加。'}
            </p>
          </div>
        ) : (
          <>
            {filteredGames.length > 0 && (
              <div className="games-grid">
                {filteredGames.map((game) => {
                  const currentProfileId =
                    selectedProfiles[game.id] || game.profiles[0]?.id || 'default';
                  const canDrag = !search.trim();
                  const isDragging = draggedGameId === game.id;
                  const isDragOver = dragOverGameId === game.id && draggedGameId !== game.id;
                  return (
                    <div
                      className={`game-card${canDrag ? ' is-draggable' : ''}${
                        isDragging ? ' is-dragging' : ''
                      }${isDragOver ? ' is-drag-over' : ''}`}
                      key={game.id}
                      draggable={canDrag}
                      onDragStart={(e) => {
                        if (!canDrag) return;
                        setDraggedGameId(game.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', game.id);
                      }}
                      onDragOver={(e) => {
                        if (!canDrag || !draggedGameId) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverGameId !== game.id) {
                          setDragOverGameId(game.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverGameId === game.id) {
                          setDragOverGameId(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const sourceId = draggedGameId || e.dataTransfer.getData('text/plain');
                        if (sourceId && sourceId !== game.id) {
                          handleReorderGames(sourceId, game.id);
                        }
                        setDraggedGameId(null);
                        setDragOverGameId(null);
                      }}
                      onDragEnd={() => {
                        setDraggedGameId(null);
                        setDragOverGameId(null);
                      }}
                    >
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

            {matchedPresets.length > 0 && (
              <section className="preset-section">
                <div className="preset-header">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={14} style={{ color: 'var(--accent)' }} />
                    内置官方网页云游戏推荐（点击添加到主界面）
                  </span>
                  <span>匹配 {matchedPresets.length} 款</span>
                </div>
                <div className="preset-grid">
                  {matchedPresets.map((preset) => (
                    <div className="preset-card" key={preset.id}>
                      <div className="preset-card-info">
                        <div className="preset-icon">
                          <img
                            src={preset.icon}
                            alt={preset.name}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 600 }}>{preset.name}</div>
                          <div
                            style={{
                              fontSize: 11,
                              color: 'var(--text-muted)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {preset.publisher} · {preset.url}
                          </div>
                        </div>
                      </div>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleAddPreset(preset)}
                      >
                        <Plus size={13} />
                        添加
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <footer className="footer-bar">
        <span>提示：支持搜索内置官方云游戏或直接添加 · 按住卡片可自由拖动排序</span>
        <div className="footer-links">
          <button
            className="btn btn-ghost btn-sm"
            title="前往 GitHub 仓库点 Star"
            onClick={() => window.cloudGameHub.openExternal(REPO_URL)}
          >
            <Star size={14} />
            Star
          </button>
          <button
            className="btn btn-ghost btn-sm"
            title="提交 Bug 反馈或功能建议"
            onClick={() => window.cloudGameHub.openExternal(ISSUES_URL)}
          >
            <Bug size={14} />
            反馈 Issue
          </button>
        </div>
      </footer>

      {editingGame !== undefined && (
        <GameModal
          initial={editingGame}
          existingGames={config?.games ?? []}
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

      {confirmDialog && (
        <div className="modal-backdrop" onClick={() => setConfirmDialog(null)}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{confirmDialog.title}</div>
              <button className="btn btn-ghost" onClick={() => setConfirmDialog(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                {confirmDialog.message}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setConfirmDialog(null)}>
                取消
              </button>
              <button className="btn btn-danger" onClick={confirmDialog.onConfirm}>
                {confirmDialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span>{toast}</span>
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: 2 }}
            onClick={() => setToast(null)}
            title="关闭提示"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
