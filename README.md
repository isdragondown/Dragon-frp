# 龙龙frp 🐉

跨平台 FRP 管理工具，支持 macOS 与 Windows。可从 GitHub 下载 [fatedier/frp](https://github.com/fatedier/frp) 各版本，管理 frpc / frps 配置，选择性启动代理，并查看历史运行日志。

**仓库地址：** https://github.com/isdragondown/Dragon-frp

---

## 功能特性

### 启动管理
- 创建、编辑、删除 frpc / frps 配置档案
- 内置客户端与服务端配置示例，开箱即用
- 自动解析配置中的本地地址、远端地址、协议类型
- 支持多代理（`[[proxies]]`）展示与**选择性启用**端口
- 一键启动 / 停止 FRP 进程，实时查看运行状态

### 版本下载
- 从 GitHub Releases 自动获取 [fatedier/frp](https://github.com/fatedier/frp) 可用版本列表
- 支持 **Apple Silicon (arm64)** 与 **Intel (amd64)** 架构
- 一键下载、解压并安装到本地
- 管理已安装的 FRP 版本，启动时选择对应版本

### 运行日志
- 独立日志页面，运行中实时输出 stdout / stderr
- 自动记录每次启动的历史会话（开始时间、结束时间、运行时长）
- 支持按配置档案筛选，查看历史日志详情
- 运行中的会话不可删除，停止后可清理历史记录

### 关于
- 应用版本信息与 GitHub 仓库链接
- 赞赏支持（支付宝 / 微信）

---

## 下载安装

在 [Releases](https://github.com/isdragondown/Dragon-frp/releases) 页面下载对应平台的安装包：

| 文件 | 平台 |
|------|------|
| `龙龙frp-1.0.0-arm64.dmg` | macOS Apple Silicon |
| `龙龙frp-1.0.0.dmg` | macOS Intel |
| `龙龙frp-1.0.0-arm64-mac.zip` | macOS Apple Silicon 便携版 |
| `龙龙frp-1.0.0-mac.zip` | macOS Intel 便携版 |
| `龙龙frp-1.0.0-win.zip` | Windows x64 |
| `龙龙frp-1.0.0-arm64-win.zip` | Windows ARM64 |

### macOS

1. 打开 `.dmg`，将「龙龙frp」拖入「应用程序」文件夹
2. 首次运行若提示「无法验证开发者」，请 **右键 → 打开** 即可

### Windows

1. 解压 `.zip` 到任意目录
2. 运行 `龙龙frp.exe`
3. 若 SmartScreen 拦截，点击「更多信息」→「仍要运行」

> Windows 版会自动下载 `frp_*_windows_*.zip` 格式的 FRP 官方包。

---

## 快速上手

1. **下载 FRP 版本** — 进入「版本下载」，选择版本与架构，点击下载安装
2. **创建配置** — 在「启动管理」点击「新建配置」，选择 frpc 或 frps，可基于内置示例修改
3. **选择代理** — 若配置含多个 `[[proxies]]`，可勾选需要启用的代理端口
4. **启动运行** — 选择已安装的 FRP 版本，点击「启动」
5. **查看日志** — 在「运行日志」查看实时输出或历史记录

---

## 数据存储路径

应用数据保存在系统用户目录下：

| 内容 | macOS | Windows |
|------|-------|---------|
| FRP 二进制 | `~/Library/Application Support/longlong-frp/frp-versions/` | `%APPDATA%\longlong-frp\frp-versions\` |
| 配置档案 | `~/Library/Application Support/longlong-frp/profiles/` | `%APPDATA%\longlong-frp\profiles\` |
| 历史日志 | `~/Library/Application Support/longlong-frp/logs/` | `%APPDATA%\longlong-frp\logs\` |

---

## FRP 官方下载地址格式

macOS：

```
https://github.com/fatedier/frp/releases/download/v{版本}/frp_{版本}_darwin_{架构}.tar.gz
```

Windows：

```
https://github.com/fatedier/frp/releases/download/v{版本}/frp_{版本}_windows_{架构}.zip
```

示例：

- `https://github.com/fatedier/frp/releases/download/v0.64.0/frp_0.64.0_darwin_arm64.tar.gz`
- `https://github.com/fatedier/frp/releases/download/v0.64.0/frp_0.64.0_windows_amd64.zip`

---

## 赞赏支持

如果这个工具对你有帮助，欢迎扫码赞赏 ☕

<p align="center">
  <img src="src/assets/donate/alipay-qr.jpg" width="180" alt="支付宝赞赏码" />
  &nbsp;&nbsp;&nbsp;
  <img src="src/assets/donate/wechat-qr.jpg" width="180" alt="微信赞赏码" />
</p>

<p align="center">
  <b>支付宝</b>
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <b>微信</b>
</p>

---

## 开发

### 环境要求

- Node.js 18+
- npm 9+

### 安装与运行

```bash
# 克隆仓库
git clone https://github.com/isdragondown/Dragon-frp.git
cd Dragon-frp

# 安装依赖
npm install

# 启动开发模式（Vite + Electron 热重载）
npm run electron:dev
```

### 项目结构

```
Dragon-frp/
├── electron/           # Electron 主进程
│   ├── main.ts         # 入口、IPC 注册
│   ├── preload.ts      # 预加载脚本
│   └── services/       # FRP 下载、配置解析、进程管理、日志等
├── src/                # React 前端
│   ├── pages/          # 启动管理、运行日志、版本下载、关于
│   ├── components/     # 通用组件
│   └── assets/donate/  # 赞赏二维码图片
├── release/            # 打包产物输出目录
└── package.json
```

---

## 构建发布包

```bash
# 安装依赖
npm install

# 仅 macOS（dmg + zip，含 arm64 和 x64）
npm run electron:build:mac

# 仅 Windows（zip 便携包，含 x64 和 arm64）
npm run electron:build:win

# 同时打包 macOS + Windows
npm run electron:build:all
```

打包产物输出到 `release/` 目录。

---

## 技术栈

- [Electron](https://www.electronjs.org/) 33
- [React](https://react.dev/) 18 + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/) 6
- [electron-builder](https://www.electron.build/) 25

---

## 相关项目

- [fatedier/frp](https://github.com/fatedier/frp) — 高性能反向代理工具

---

## License

MIT
