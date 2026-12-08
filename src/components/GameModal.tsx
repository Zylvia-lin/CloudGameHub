import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, Globe, Upload, X } from 'lucide-react';
import type { GameConfig, LaunchMode } from '../../shared/types';

interface GameModalProps {
  initial?: GameConfig | null;
  existingGames: GameConfig[];
  onClose: () => void;
  onSave: (game: GameConfig) => void;
}

const PRESET_RESOLUTIONS = [
  { label: '1280 × 720 (720p)', width: 1280, height: 720 },
  { label: '1600 × 900 (900p)', width: 1600, height: 900 },
  { label: '1920 × 1080 (1080p)', width: 1920, height: 1080 },
  { label: '2560 × 1440 (2K)', width: 2560, height: 1440 },
];

export const GameModal: React.FC<GameModalProps> = ({
  initial,
  existingGames,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initial?.name ?? '');
  const [url, setUrl] = useState(initial?.url ?? 'https://');
  const [icon, setIcon] = useState(initial?.icon ?? '');
  const [iconError, setIconError] = useState(false);
  const [launchMode, setLaunchMode] = useState<LaunchMode>(initial?.launchMode ?? 'windowed');
  const [width, setWidth] = useState(initial?.width ?? 1600);
  const [height, setHeight] = useState(initial?.height ?? 900);
  const [userAgent, setUserAgent] = useState(initial?.userAgent ?? '');
  const [fetchingIcon, setFetchingIcon] = useState(false);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [error, setError] = useState('');
  const lastFetchedUrlRef = useRef('');

  // 输入有效链接时，若游戏名（或图标）为空则自动读取网页标题与图标
  useEffect(() => {
    const trimmed = url.trim();
    if (!/^https?:\/\/[^/\s]+\.[^/\s]+/i.test(trimmed)) return;
    if (trimmed === lastFetchedUrlRef.current) return;
    if (name.trim() && icon.trim()) return;

    const timer = setTimeout(async () => {
      try {
        new URL(trimmed);
      } catch {
        return;
      }
      lastFetchedUrlRef.current = trimmed;
      setFetchingMeta(true);
      try {
        const meta = await window.cloudGameHub.fetchUrlMeta(trimmed);
        if (meta) {
          if (meta.title) {
            setName((prev) => (prev.trim() ? prev : meta.title!));
          }
          if (meta.icon) {
            setIcon((prev) => (prev.trim() ? prev : meta.icon!));
          }
        }
      } finally {
        setFetchingMeta(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [url, name, icon]);

  const handleFetchFavicon = async () => {
    if (!url.trim()) return;
    setFetchingIcon(true);
    try {
      const fetched = await window.cloudGameHub.fetchFavicon(url.trim());
      if (fetched) setIcon(fetched);
    } finally {
      setFetchingIcon(false);
    }
  };

  const handlePickIcon = async () => {
    const dataUrl = await window.cloudGameHub.pickIconFile();
    if (dataUrl) setIcon(dataUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = url.trim();
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmedUrl);
    } catch {
      setError('请输入有效的启动 URL（以 http:// 或 https:// 开头）');
      return;
    }

    let finalName = name.trim();
    let finalIcon = icon.trim();

    if (!finalName) {
      setFetchingMeta(true);
      try {
        const meta = await window.cloudGameHub.fetchUrlMeta(trimmedUrl);
        finalName = meta?.title?.trim() || parsedUrl.hostname;
        if (!finalIcon && meta?.icon) {
          finalIcon = meta.icon;
        }
      } finally {
        setFetchingMeta(false);
      }
    }

    const normalizedUrl = trimmedUrl.replace(/\/+$/, '').toLowerCase();

    const duplicatedName = existingGames.find(
      (g) =>
        g.id !== initial?.id &&
        g.name.trim().toLowerCase() === finalName.toLowerCase()
    );
    if (duplicatedName) {
      setError(`游戏库中已有同名游戏「${duplicatedName.name}」，请勿重复添加`);
      return;
    }

    const duplicatedUrl = existingGames.find(
      (g) =>
        g.id !== initial?.id &&
        g.url.trim().replace(/\/+$/, '').toLowerCase() === normalizedUrl
    );
    if (duplicatedUrl) {
      setError(`该链接已存在于「${duplicatedUrl.name}」中，请勿重复添加`);
      return;
    }

    const now = Date.now();
    const game: GameConfig = {
      id: initial?.id ?? `game-${now}`,
      name: finalName,
      url: trimmedUrl,
      icon: finalIcon || undefined,
      launchMode,
      width: Math.max(800, Number(width) || 1600),
      height: Math.max(450, Number(height) || 900),
      userAgent: userAgent.trim() || undefined,
      profiles: initial?.profiles ?? [{ id: 'default', name: '默认账号', createdAt: now }],
      lastUsedProfileId: initial?.lastUsedProfileId ?? 'default',
      createdAt: initial?.createdAt ?? now,
    };
    onSave(game);
  };

  return (
    <div className="modal-backdrop">
      <form className="modal" onSubmit={handleSubmit}>
        <div className="modal-header">
          <div className="modal-title">{initial ? '编辑云游戏' : '添加云游戏'}</div>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {error && (
            <div style={{ color: '#fca5a5', fontSize: 13 }}>{error}</div>
          )}

          <div className="form-group">
            <label className="form-label">
              游戏名称（留空则自动读取网页标题{fetchingMeta ? ' · 读取中...' : ''}）
            </label>
            <input
              className="form-input"
              placeholder="例如：云·终末地（留空自动获取）"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label">启动 URL</label>
            <input
              className="form-input"
              placeholder="https://endfield.hypergryph.com/cloud"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">游戏图标（自动抓取或本地上传）</label>
            <div className="form-row">
              <div className="preset-icon" title="图标预览">
                {icon.trim() && !iconError ? (
                  <img
                    src={icon.trim()}
                    alt="图标预览"
                    onError={() => setIconError(true)}
                  />
                ) : (
                  <Gamepad2 size={18} />
                )}
              </div>
              <input
                className="form-input"
                placeholder="图标 URL 或本地图片"
                value={icon}
                onChange={(e) => {
                  setIconError(false);
                  setIcon(e.target.value);
                }}
              />
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  setIconError(false);
                  await handleFetchFavicon();
                }}
                disabled={fetchingIcon}
              >
                <Globe size={14} />
                {fetchingIcon ? '抓取中...' : '抓取 Favicon'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  setIconError(false);
                  await handlePickIcon();
                }}
              >
                <Upload size={14} />
                本地上传
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">默认启动模式</label>
            <select
              className="select-input"
              value={launchMode}
              onChange={(e) => setLaunchMode(e.target.value as LaunchMode)}
            >
              <option value="windowed">窗口化（自定义分辨率）</option>
              <option value="borderless">无边框全屏</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">初始窗口分辨率</label>
            <div className="form-row">
              <input
                type="number"
                className="form-input"
                value={width}
                min={800}
                onChange={(e) => setWidth(Number(e.target.value))}
                placeholder="宽度"
              />
              <span style={{ color: 'var(--text-muted)' }}>×</span>
              <input
                type="number"
                className="form-input"
                value={height}
                min={450}
                onChange={(e) => setHeight(Number(e.target.value))}
                placeholder="高度"
              />
              <select
                className="select-input"
                value=""
                onChange={(e) => {
                  const preset = PRESET_RESOLUTIONS[Number(e.target.value)];
                  if (preset) {
                    setWidth(preset.width);
                    setHeight(preset.height);
                  }
                }}
              >
                <option value="">快捷预设...</option>
                {PRESET_RESOLUTIONS.map((p, idx) => (
                  <option key={p.label} value={idx}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">自定义 User-Agent（可选，留空使用默认）</label>
            <input
              className="form-input"
              placeholder="例如：Mozilla/5.0 (Windows NT 10.0; Win64; x64) ..."
              value={userAgent}
              onChange={(e) => setUserAgent(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary">
            保存配置
          </button>
        </div>
      </form>
    </div>
  );
};
