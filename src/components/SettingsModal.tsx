import React, { useEffect, useState } from 'react';
import { Bug, Download, ExternalLink, Star, Upload, X } from 'lucide-react';
import type { AppSettings, CloseAction, HotkeyConfig, ThemeMode } from '../../shared/types';
import { ISSUES_URL, REPO_URL } from '../data/presetCloudGames';

interface SettingsModalProps {
  settings: AppSettings;
  onClose: () => void;
  onSave: (settings: AppSettings) => void;
  onExport: () => void;
  onImport: () => void;
}

const HOTKEY_LABELS: { key: keyof HotkeyConfig; label: string }[] = [
  { key: 'toggleFullscreen', label: '切换全屏 / 窗口' },
  { key: 'toggleMute', label: '静音 / 取消静音' },
  { key: 'forceReload', label: '强制重载当前游戏' },
  { key: 'toggleDevTools', label: '打开 / 关闭 DevTools' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onClose,
  onSave,
  onExport,
  onImport,
}) => {
  const [draft, setDraft] = useState<AppSettings>({
    ...settings,
    hotkeys: { ...settings.hotkeys },
  });

  useEffect(() => {
    setDraft({
      ...settings,
      hotkeys: { ...settings.hotkeys },
    });
  }, [settings]);

  const handleHotkeyCapture = (field: keyof HotkeyConfig, e: React.KeyboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const parts: string[] = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    if (e.metaKey) parts.push('Meta');

    const key = e.key;
    if (!['Control', 'Shift', 'Alt', 'Meta'].includes(key)) {
      parts.push(key.length === 1 ? key.toUpperCase() : key);
      setDraft((prev) => ({
        ...prev,
        hotkeys: { ...prev.hotkeys, [field]: parts.join('+') },
      }));
    }
  };

  const handleBossKeyCapture = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.key === 'Backspace' || e.key === 'Delete') {
      setDraft((prev) => ({ ...prev, bossKey: '' }));
      return;
    }
    const parts: string[] = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    if (e.metaKey) parts.push('Meta');

    const key = e.key;
    if (!['Control', 'Shift', 'Alt', 'Meta'].includes(key)) {
      parts.push(key.length === 1 ? key.toUpperCase() : key);
      setDraft((prev) => ({ ...prev, bossKey: parts.join('+') }));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">客户端设置</div>
          <button className="btn btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="toggle-row">
            <div>
              <div className="toggle-info-title">界面配色主题</div>
              <div className="toggle-info-desc">默认跟随系统暗黑/浅色模式，也可手动切换</div>
            </div>
            <select
              className="select-input"
              style={{ flex: '0 0 130px' }}
              value={draft.theme}
              onChange={(e) => setDraft({ ...draft, theme: e.target.value as ThemeMode })}
            >
              <option value="system">跟随系统</option>
              <option value="dark">暗黑模式</option>
              <option value="light">浅色模式</option>
            </select>
          </div>

          <div className="toggle-row">
            <div>
              <div className="toggle-info-title">主窗口关闭行为</div>
              <div className="toggle-info-desc">点击主窗口右上角关闭时，选择隐藏到系统托盘或直接退出</div>
            </div>
            <select
              className="select-input"
              style={{ flex: '0 0 140px' }}
              value={draft.closeAction}
              onChange={(e) => setDraft({ ...draft, closeAction: e.target.value as CloseAction })}
            >
              <option value="ask">每次询问</option>
              <option value="tray">最小化到托盘</option>
              <option value="exit">直接退出</option>
            </select>
          </div>

          <div className="toggle-row">
            <div>
              <div className="toggle-info-title">老板键（全局一键隐藏 / 恢复）</div>
              <div className="toggle-info-desc">按下后立即隐藏主窗口与所有游戏窗口并静音（按 Backspace 清空）</div>
            </div>
            <input
              className="form-input"
              style={{ width: 140, textAlign: 'center' }}
              value={draft.bossKey || '已禁用'}
              readOnly
              onKeyDown={handleBossKeyCapture}
              title="点击后按下期望的组合键，按 Backspace 可禁用"
            />
          </div>

          <div className="toggle-row">
            <div>
              <div className="toggle-info-title">关闭游戏窗口前二次确认</div>
              <div className="toggle-info-desc">防止误点关闭按钮导致云游戏掉线</div>
            </div>
            <input
              type="checkbox"
              checked={draft.confirmOnClose}
              onChange={(e) => setDraft({ ...draft, confirmOnClose: e.target.checked })}
              style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
            />
          </div>

          <div className="toggle-row">
            <div>
              <div className="toggle-info-title">启动时自动检查 GitHub Release 更新</div>
              <div className="toggle-info-desc">发现新版本时自动提示并展示更新日志</div>
            </div>
            <input
              type="checkbox"
              checked={draft.autoCheckUpdate}
              onChange={(e) => setDraft({ ...draft, autoCheckUpdate: e.target.checked })}
              style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
            />
          </div>

          <div className="form-group">
            <label className="form-label">客户端控制热键（点击输入框并按下组合键）</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {HOTKEY_LABELS.map(({ key, label }) => (
                <div className="form-row" key={key}>
                  <span style={{ width: 160, fontSize: 13, color: 'var(--text-secondary)' }}>
                    {label}
                  </span>
                  <input
                    className="form-input"
                    value={draft.hotkeys[key]}
                    readOnly
                    onKeyDown={(e) => handleHotkeyCapture(key, e)}
                    title="点击后按下期望的组合键"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">配置导入 / 导出（JSON）</label>
            <div className="form-row">
              <button type="button" className="btn" onClick={onImport}>
                <Upload size={14} />
                导入配置
              </button>
              <button type="button" className="btn" onClick={onExport}>
                <Download size={14} />
                导出配置
              </button>
            </div>
          </div>

          <div className="form-group" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <label className="form-label">赞助支持（免费开源 · 请作者喝杯咖啡）</label>
            <div className="donate-grid">
              <div className="donate-card">
                <img src="./donate_wechat.png" alt="微信赞赏码" />
                <span>微信赞赏</span>
              </div>
              <div className="donate-card">
                <img src="./donate_alipay.png" alt="支付宝赞赏码" />
                <span>支付宝赞赏</span>
              </div>
            </div>
          </div>

          <div className="form-group" style={{ paddingTop: 6, borderTop: '1px solid var(--border)' }}>
            <label className="form-label">项目仓库与问题反馈</label>
            <div className="form-row">
              <button
                type="button"
                className="btn"
                onClick={() => window.cloudGameHub.openExternal(REPO_URL)}
              >
                <Star size={14} />
                GitHub 仓库（求 Star）
                <ExternalLink size={12} style={{ opacity: 0.7 }} />
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => window.cloudGameHub.openExternal(ISSUES_URL)}
              >
                <Bug size={14} />
                反馈 Issue / 建议
                <ExternalLink size={12} style={{ opacity: 0.7 }} />
              </button>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn btn-primary" onClick={() => onSave(draft)}>
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
};
