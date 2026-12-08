import React from 'react';
import { Download, RefreshCw, RotateCcw, X } from 'lucide-react';
import type { UpdateState } from '../../shared/types';

interface UpdateModalProps {
  state: UpdateState;
  onClose: () => void;
  onCheck: () => void;
  onDownload: () => void;
  onInstall: () => void;
}

function renderReleaseNotes(raw?: string) {
  if (!raw || !raw.trim()) {
    return <div style={{ color: 'var(--text-muted)' }}>暂无更新日志说明。</div>;
  }

  // 去除可能由 GitHub Releases API 返回的简单 HTML 标签，逐行渲染
  const cleaned = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line, idx) => {
    const isHeading = line.startsWith('#') || line.startsWith('✨') || line.startsWith('🐛') || line.startsWith('🔧');
    const isFeat = /新增|feat|✨/i.test(line);
    const isFix = /修复|fix|bug|🐛/i.test(line);

    let className = 'changelog-line';
    if (isHeading && line.startsWith('#')) {
      className += ' changelog-heading';
    } else if (isFeat) {
      className += ' changelog-feat';
    } else if (isFix) {
      className += ' changelog-fix';
    }

    return (
      <div key={idx} className={className}>
        {line.replace(/^#+\s*/, '')}
      </div>
    );
  });
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  state,
  onClose,
  onCheck,
  onDownload,
  onInstall,
}) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">版本更新（GitHub Releases）</div>
          <button className="btn btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="toggle-row">
            <div>
              <div className="toggle-info-title">当前版本：v{state.currentVersion}</div>
              <div className="toggle-info-desc">
                {state.status === 'checking' && '正在连接 GitHub Releases 检查更新...'}
                {state.status === 'available' && `发现新版本 v${state.latestVersion}`}
                {state.status === 'not-available' && '当前已是最新版本'}
                {state.status === 'downloading' && `正在下载更新包 (${state.progress ?? 0}%)...`}
                {state.status === 'downloaded' && `新版本 v${state.latestVersion} 已下载完成，重启即可安装`}
                {state.status === 'error' && `检查更新出错：${state.error}`}
                {state.status === 'idle' && '点击下方按钮检查最新版本'}
              </div>
            </div>
            <button
              className="btn btn-sm"
              onClick={onCheck}
              disabled={state.status === 'checking' || state.status === 'downloading'}
            >
              <RefreshCw size={14} />
              检查更新
            </button>
          </div>

          {state.status === 'downloading' && (
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${state.progress ?? 0}%` }} />
            </div>
          )}

          {state.releaseNotes && (
            <div className="form-group">
              <label className="form-label">新版更新日志（逐行展示新增功能与 Bug 修复）</label>
              <div className="changelog-box">{renderReleaseNotes(state.releaseNotes)}</div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>
            关闭
          </button>
          {state.status === 'available' && (
            <button className="btn btn-primary" onClick={onDownload}>
              <Download size={14} />
              下载更新
            </button>
          )}
          {state.status === 'downloaded' && (
            <button className="btn btn-primary" onClick={onInstall}>
              <RotateCcw size={14} />
              立即重启并安装
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
