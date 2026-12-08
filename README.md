<div align="center">

<img src="public/icon.png" width="128" height="128" alt="CloudGame Hub Logo" />

# CloudGame Hub

**基于 Electron 的 Windows 通用网页云游戏桌面客户端**

大部分云游戏只提供移动端app但是没有pc端客户端，解决普通浏览器玩网页云游戏（如《云·终末地》等）时的快捷键冲突、鼠标侧键误触、浏览器手势、无法纯净全屏与多开串号痛点

<p>
  <a href="https://github.com/Zylvia-lin/CloudGameHub">GitHub 仓库</a> ·
  <a href="https://github.com/Zylvia-lin/CloudGameHub/releases">下载最新版</a> ·
  <a href="https://github.com/Zylvia-lin/CloudGameHub/issues">问题反馈</a> ·
  <a href="#赞助支持">赞助支持</a>
</p>

[![Release](https://img.shields.io/github/v/release/Zylvia-lin/CloudGameHub?style=flat-square&color=6366f1)](https://github.com/Zylvia-lin/CloudGameHub/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/Zylvia-lin/CloudGameHub/release.yml?style=flat-square&label=Windows%20Build)](https://github.com/Zylvia-lin/CloudGameHub/actions)
[![Electron](https://img.shields.io/badge/Electron-35-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/github/license/Zylvia-lin/CloudGameHub?style=flat-square)](https://github.com/Zylvia-lin/CloudGameHub)

</div>

---

## 赞助支持

本软件**完全免费、开源**，无广告、无任何功能限制。

如果你在使用过程中觉得它确实帮到了你、为你带来了更流畅纯净的云游戏体验，欢迎：
- 在 GitHub 仓库 [Zylvia-lin/CloudGameHub](https://github.com/Zylvia-lin/CloudGameHub) 点一个 **⭐ Star**；
- 或者扫描下方二维码请作者喝杯咖啡，你的支持是我持续维护和迭代的动力，非常感谢！

<table>
  <tr>
    <td align="center">
      <b>微信赞赏</b><br />
      <img src="assets/donate_wechat.png" alt="微信赞赏码" width="200" />
    </td>
    <td align="center">
      <b>支付宝赞赏</b><br />
      <img src="assets/donate_alipay.png" alt="支付宝赞赏码" width="200" />
    </td>
  </tr>
</table>

---

## ✨ 核心功能

### 1. 🎮 游戏库管理（启动器主窗口）
- **开箱即用**：默认内置《云·终末地》（`https://endfield.hypergryph.com/cloud`）示例配置。
- **自由扩展**：支持任意网页云游戏的添加、编辑与删除。
- **个性化配置**：
  - 自动抓取网站 Favicon 或上传本地图标
  - 支持「窗口化（自定义分辨率 + 常用预设）」与「无边框全屏」启动模式
  - 支持可选自定义 `User-Agent`，兼容检测设备类型的云游戏页面
- **配置持久化**：本地 JSON 自动保存，支持一键导入 / 导出配置文件。

### 2. 👥 多开与独立账号会话隔离
- **真正多开**：支持同时启动多个游戏窗口（同一款游戏多开多个号，或同时运行不同云游戏）。
- **独立会话分区**：每个账号实例均使用独立的 `session.fromPartition('persist:<gameId>_<profileId>')`，Cookie、LocalStorage 与登录态完全隔离，不串号且各自持久化登录状态。
- **一键清缓存**：支持针对单个账号实例一键清理缓存与登录态。
- **任务栏清晰区分**：窗口标题始终显示 `游戏名 - 账号名`，并在主界面提供运行中实例快捷管理栏（聚焦、静音、关闭）。

### 3. 🛡️ 游戏容器防误触与云游戏优化
- **彻底拦截浏览器干扰快捷键**：
  - 禁用 `F5`、`Ctrl+R`、`Ctrl+Shift+R`（防误刷新掉线）
  - 禁用 `Ctrl+W`、`Ctrl+F4`（防误关游戏）
  - 禁用 `Ctrl+T`、`Ctrl+N`、`Ctrl+Tab`、`Ctrl+L`、`Ctrl+F`、`Ctrl+P`、`Ctrl+S`
  - 禁用 `Alt+Left` / `Alt+Right`（防误前进/后退）
  - 禁用 `Ctrl++` / `Ctrl+-` / `Ctrl+0` 与 `Ctrl+滚轮`（防画面缩放）
  - 接管 `F11` 默认行为，同时完整透传 `WASD`、`Shift`、`Ctrl`、`Alt`、`Tab`、`Esc`、`F1-F12` 等游戏常用按键
- **拦截鼠标手势与误操作**：
  - 拦截鼠标侧键（前进 / 后退）导航
  - 禁用浏览器默认右键菜单（保留游戏内右键逻辑）
  - 禁用双指捏合缩放与触摸板横向滑动后退
  - 阻止网页弹出新浏览器窗口
  - 关闭游戏窗口前二次确认（可在设置中开关）
- **云游戏专项优化**：
  - 完整放行 Pointer Lock（鼠标锁定）、Fullscreen API、Gamepad API（手柄）、WebRTC 硬件加速解码、音频与剪贴板权限
  - 游戏窗口运行期间自动开启 `powerSaveBlocker` 防止息屏/休眠，所有游戏窗口关闭后自动释放

### 4. ⌨️ 轻量客户端控制热键（可在设置中自定义）

| 默认热键 | 功能说明 |
| :--- | :--- |
| `Ctrl + Shift + F11` | 切换全屏 / 窗口模式 |
| `Ctrl + Shift + M` | 静音 / 取消静音当前游戏窗口 |
| `Ctrl + Shift + R` | 强制重载当前游戏页面 |
| `Ctrl + Shift + D` | 打开 / 关闭当前窗口的 DevTools |

### 5. 🔄 GitHub Releases 自动更新 & Actions 一键构建
- 集成 `electron-updater`，启动时自动检测 GitHub Releases 新版本。
- 客户端内置更新弹窗，**逐行分类高亮展示**新版本的 **✨ 新增功能** 与 **🐛 Bug 修复**，支持一键下载与重启安装。
- 内置 GitHub Actions 工作流，一键即可在云端打包 **Windows NSIS 安装包** 与 **Portable 绿色免安装版**。

---

## 📦 下载与安装

前往 [Releases 页面](https://github.com/Zylvia-lin/CloudGameHub/releases) 下载最新版本：
- **安装包版（推荐，支持自动更新，安装时可选「仅为当前用户」或「为所有用户」安装及自定义路径）**：`CloudGame Hub-<版本号>-x64-nsis.exe`
- **绿色免安装便携版**：`CloudGame Hub-<版本号>-x64-Portable.exe`

---

## 🛠️ 本地开发与打包

### 环境要求
- Node.js `>= 20`
- Windows 10 / 11

### 常用命令

```bash
# 1. 克隆仓库
git clone https://github.com/Zylvia-lin/CloudGameHub.git
cd CloudGameHub

# 2. 安装依赖
npm install

# 3. 启动开发环境
npm run dev

# 4. TypeScript 类型检查
npm run typecheck

# 5. 打包 Windows 安装包（NSIS）+ 便携版（Portable）
npm run build
```

打包产物位于 `release/<版本号>/` 目录。

---

## 🚀 GitHub Actions 一键构建与发布

1. **提交规范**（用于自动生成逐行分类更新日志）：
   - `feat: 新增xxx功能` → 自动归类到 **✨ 新增功能**
   - `fix: 修复xxx问题` → 自动归类到 **🐛 Bug 修复**
   - 其他提交 → 自动归类到 **🔧 其他优化与维护**
2. **触发发布（二选一）**：
   - **方式 A（推荐，网页一键构建）**：打开仓库的 **Actions → Build & Release Windows → Run workflow**，可选填入版本号（如 `1.0.1`），点击运行即可自动构建并发布 Release。
   - **方式 B（Git 标签触发）**：
     ```bash
     git tag v1.0.1
     git push origin v1.0.1
     ```

---

## 🧱 技术栈
- **桌面框架**：Electron 35 + `electron-builder` + `electron-updater`
- **前端界面**：React 19 + TypeScript + Vite + Lucide Icons
- **CI / CD**：GitHub Actions (`windows-latest`)

## 📄 开源协议
本项目基于 [MIT License](LICENSE) 开源。
