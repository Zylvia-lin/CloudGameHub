import React, { useState } from 'react';
import { Play, Plus, Trash2, Eraser, X } from 'lucide-react';
import type { GameConfig, GameProfile } from '../../shared/types';

interface ProfileModalProps {
  game: GameConfig;
  onClose: () => void;
  onUpdateProfiles: (gameId: string, profiles: GameProfile[]) => void;
  onLaunch: (gameId: string, profileId: string) => void;
  onClearSession: (gameId: string, profileId: string, profileName: string) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  game,
  onClose,
  onUpdateProfiles,
  onLaunch,
  onClearSession,
}) => {
  const [newName, setNewName] = useState('');

  const handleAdd = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const next: GameProfile = {
      id: `p-${Date.now()}`,
      name: trimmed,
      createdAt: Date.now(),
    };
    onUpdateProfiles(game.id, [...game.profiles, next]);
    setNewName('');
  };

  const handleDelete = (profileId: string) => {
    if (game.profiles.length <= 1) return;
    onUpdateProfiles(
      game.id,
      game.profiles.filter((p) => p.id !== profileId)
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">多开账号与会话管理 · {game.name}</div>
          <button className="btn btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            每个账号实例均使用独立的 <code>Session Partition</code>，Cookie 与登录态完全隔离，支持同时多开且不会串号。
          </div>

          <div className="form-row">
            <input
              className="form-input"
              placeholder="输入新账号/实例名称（如：小号1、官服号）"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAdd();
              }}
            />
            <button className="btn btn-primary" onClick={handleAdd}>
              <Plus size={14} />
              新增账号
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {game.profiles.map((profile) => (
              <div className="profile-item" key={profile.id}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{profile.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    分区: persist:{game.id}_{profile.id}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => onLaunch(game.id, profile.id)}
                  >
                    <Play size={13} />
                    启动
                  </button>
                  <button
                    className="btn btn-sm"
                    title="清理该账号的缓存与登录态"
                    onClick={() => onClearSession(game.id, profile.id, profile.name)}
                  >
                    <Eraser size={13} />
                    清缓存
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    disabled={game.profiles.length <= 1}
                    title={game.profiles.length <= 1 ? '至少保留一个默认账号' : '删除账号实例'}
                    onClick={() => handleDelete(profile.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
