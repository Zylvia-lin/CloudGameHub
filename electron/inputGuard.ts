import type { BrowserWindow, Input } from 'electron';
import type { HotkeyConfig } from '../shared/types';

interface ParsedHotkey {
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
  key: string;
}

export function parseHotkey(combo: string): ParsedHotkey | null {
  if (!combo || !combo.trim()) return null;
  const parts = combo
    .split('+')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return null;

  const parsed: ParsedHotkey = {
    ctrl: false,
    shift: false,
    alt: false,
    meta: false,
    key: '',
  };

  for (const part of parts) {
    if (part === 'ctrl' || part === 'control' || part === 'cmdorctrl') {
      parsed.ctrl = true;
    } else if (part === 'shift') {
      parsed.shift = true;
    } else if (part === 'alt' || part === 'option') {
      parsed.alt = true;
    } else if (part === 'meta' || part === 'cmd' || part === 'super') {
      parsed.meta = true;
    } else {
      parsed.key = part;
    }
  }

  return parsed.key ? parsed : null;
}

function normalizeInputKey(input: Input): string {
  const key = input.key.toLowerCase();
  if (key === ' ') return 'space';
  return key;
}

export function matchesHotkey(input: Input, combo: string): boolean {
  const parsed = parseHotkey(combo);
  if (!parsed) return false;
  return (
    input.control === parsed.ctrl &&
    input.shift === parsed.shift &&
    input.alt === parsed.alt &&
    input.meta === parsed.meta &&
    normalizeInputKey(input) === parsed.key
  );
}

/**
 * 判断按键是否为需要拦截的浏览器默认快捷键。
 * 保证 WASD、Shift、Ctrl、Alt、Tab、Esc、F1-F12（除 F5/F11）等游戏按键正常透传。
 */
function isBlockedBrowserShortcut(input: Input): boolean {
  const key = input.key.toLowerCase();
  const code = input.code;
  const ctrl = input.control;
  const alt = input.alt;
  const shift = input.shift;

  // F5 刷新 / F11 浏览器默认全屏
  if (!ctrl && !alt && (key === 'f5' || key === 'f11')) {
    return true;
  }

  // Alt+Left / Alt+Right 浏览器前进后退
  if (alt && !ctrl && (key === 'arrowleft' || key === 'arrowright')) {
    return true;
  }

  // Ctrl 组合键
  if (ctrl && !alt) {
    // 防刷新、防关闭、防新标签/窗口、防地址栏/查找/打印/保存
    const blockedCtrlKeys = new Set([
      'r',
      'w',
      'f4',
      't',
      'n',
      'tab',
      'l',
      'f',
      'p',
      's',
      '=',
      '+',
      '-',
      '_',
      '0',
    ]);
    if (blockedCtrlKeys.has(key)) {
      return true;
    }
    if (
      code === 'NumpadAdd' ||
      code === 'NumpadSubtract' ||
      code === 'Numpad0' ||
      code === 'Equal' ||
      code === 'Minus'
    ) {
      return true;
    }
    // Ctrl+Shift+R / Ctrl+Shift+I / Ctrl+Shift+W 等
    if (shift && (key === 'r' || key === 'w' || key === 't' || key === 'n' || key === 'i')) {
      return true;
    }
  }

  return false;
}

export interface InputGuardCallbacks {
  getHotkeys: () => HotkeyConfig;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onForceReload: () => void;
  onToggleDevTools: () => void;
}

export function attachGameInputGuard(win: BrowserWindow, callbacks: InputGuardCallbacks): void {
  const wc = win.webContents;

  // 1. 移除窗口菜单栏，彻底避免 Alt 激活菜单或菜单快捷键触发
  win.setMenuBarVisibility(false);
  win.removeMenu();

  // 2. 拦截鼠标侧键（前进 / 后退）
  win.on('app-command', (event, cmd) => {
    if (cmd === 'browser-backward' || cmd === 'browser-forward') {
      event.preventDefault();
    }
  });

  // 3. 拦截键盘事件：先匹配客户端控制热键，再拦截浏览器干扰快捷键
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    const hotkeys = callbacks.getHotkeys();

    if (matchesHotkey(input, hotkeys.toggleFullscreen)) {
      event.preventDefault();
      callbacks.onToggleFullscreen();
      return;
    }
    if (matchesHotkey(input, hotkeys.toggleMute)) {
      event.preventDefault();
      callbacks.onToggleMute();
      return;
    }
    if (matchesHotkey(input, hotkeys.forceReload)) {
      event.preventDefault();
      callbacks.onForceReload();
      return;
    }
    if (matchesHotkey(input, hotkeys.toggleDevTools)) {
      event.preventDefault();
      callbacks.onToggleDevTools();
      return;
    }

    if (isBlockedBrowserShortcut(input)) {
      event.preventDefault();
    }
  });

  // 4. 禁用视觉缩放（双指捏合缩放）与重置缩放级别
  const lockZoom = () => {
    if (win.isDestroyed()) return;
    wc.setZoomFactor(1);
    wc.setVisualZoomLevelLimits(1, 1).catch(() => {});
  };

  wc.on('did-finish-load', lockZoom);
  wc.on('dom-ready', () => {
    lockZoom();
    // 禁用 Ctrl+滚轮缩放 & 阻止触摸板横向滑动后退（overscroll-behavior）
    wc.executeJavaScript(
      `
      (function() {
        if (window.__cloudGameHubGuardInstalled) return;
        window.__cloudGameHubGuardInstalled = true;
        window.addEventListener('wheel', function(e) {
          if (e.ctrlKey) {
            e.preventDefault();
          }
        }, { passive: false });
        if (document.documentElement) {
          document.documentElement.style.overscrollBehaviorX = 'none';
        }
      })();
      `,
      true
    ).catch(() => {});
  });

  // 5. 不弹出默认浏览器右键菜单，保留网页/游戏内自定义右键事件
  wc.on('context-menu', (event) => {
    event.preventDefault();
  });

  // 6. 阻止网页内链接弹出新浏览器窗口
  wc.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });
}
