# CloudGame Hub

基于 **Electron + TypeScript + Vite + React** 的 Windows 通用网页云游戏桌面客户端。

## 核心特性
- **游戏库管理**：内置《云·终末地》示例，支持自定义添加/编辑/删除云游戏、自动抓取 Favicon 或上传本地图标、自定义启动模式（窗口化/无边框全屏）、分辨率与 User-Agent，支持配置 JSON 导入/导出。
- **多开与独立账号会话隔离**：基于 `session.fromPartition('persist:<gameId>_<profileId>')`，支持同游戏多账号同时多开不串号，支持一键清理指定账号缓存/登录态。
- **游戏防误触容器**：
  - 拦截 `F5`、`Ctrl+R`、`Ctrl+W`、`Ctrl+T/N/L/F/P/S`、`Alt+Left/Right`、`Ctrl+滚轮`、`F11` 等浏览器干扰快捷键，同时完整透传 `WASD`、`Shift`、`Ctrl`、`Alt`、`Tab`、`Esc`、`F1-F12` 等游戏按键。
  - 拦截鼠标侧键前进/后退、禁用默认右键菜单（保留游戏内右键）、禁用双指缩放、阻止弹窗、关闭前二次确认。
  - 放行 Pointer Lock、Fullscreen、Gamepad、WebRTC 硬件加速解码、音频与剪贴板权限，并在游戏运行期间自动开启 `powerSaveBlocker` 防休眠。
- **轻量客户端热键**（可在设置中自定义）：
  - `Ctrl+Shift+F11`：切换全屏 / 窗口
  - `Ctrl+Shift+M`：静音 / 取消静音
  - `Ctrl+Shift+R`：强制重载当前游戏
  - `Ctrl+Shift+D`：打开 / 关闭 DevTools
- **自动更新 & GitHub Actions 一键构建**：
  - 集成 `electron-updater` 对接 GitHub Releases，客户端内逐行展示新版本的 **✨ 新增功能** 与 **🐛 Bug 修复**。
  - 支持在 GitHub Actions 页面一键触发 `Build & Release Windows` 或推送 `v*` 标签自动构建 NSIS 安装包与 Portable 免安装版。

## 本地开发与打包

```bash
# 安装依赖
npm install

# 启动开发环境
npm run dev

# 类型检查
npm run typecheck

# 打包 Windows NSIS 安装包 + Portable 便携版
npm run build
```

## 提交规范（用于自动生成逐行更新日志）
- `feat: 新增xxx功能` → 归类到 **✨ 新增功能**
- `fix: 修复xxx问题` → 归类到 **🐛 Bug 修复**
- 其他提交 → 归类到 **🔧 其他优化与维护**
