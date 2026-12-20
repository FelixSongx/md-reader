# MD Reader

一个极简的 Markdown 阅读器，UI 模仿 PDF：A4 纸张、页面阴影、`**加粗**` 显示为粉色、`` `inline code` `` 显示为粉色胶囊、二级以下标题为青色。基于 Electron。

支持暗色模式（菜单「视图」，默认跟随系统）、可调页面宽度（默认铺满窗口，「视图 → 页面宽度」可切换为固定 mm 宽度）、右侧目录栏（h1–h4，随阅读位置自动高亮跳转，Ctrl+B 折叠）、`Ctrl+F` 页内搜索（高亮 + 上下跳转）、「视图 → 阅读原文」切换显示原始 Markdown 文本（可选中复制，Ctrl+U）、「文件 → 刷新」重新读盘并恢复滚动位置，以及 CodeBuddy 导出 JSON 块（`{"type":"reasoning",...}`）自动解码为引用块。Markdown 里的相对路径图片会按文件所在目录解析显示（网络图片、`data:` 图片不受影响）。

![platform](https://img.shields.io/badge/platform-linux%20%7C%20windows-blue) ![electron](https://img.shields.io/badge/electron-33-47848f)

## 安装

从 [Releases](https://github.com/EvanSong5525/md-reader/releases) 下载对应平台的安装包。

### Linux (.deb，Ubuntu/Debian)

```bash
sudo dpkg -i md-reader_*_amd64.deb
sudo apt -f install   # 如有依赖缺失
```

### Windows (.exe)

下载 `md-reader-Setup-*.exe`，双击执行。安装完成后右键任意 `.md` 文件 → 打开方式 → 选 MD Reader → 「始终」即可。

安装包会自动：

- 把可执行文件放在 `/opt/md-reader/`
- 注册 `text/markdown` MIME 类型（关联 `.md` / `.markdown`）
- 给 `chrome-sandbox` 加上 setuid 位（postinst 脚本）
- 注册桌面入口 `MD Reader`

## 使用

### 命令行

```bash
/opt/md-reader/md-reader path/to/file.md
```

### 双击打开

把 MD Reader 设为 `.md` 的全局默认：

```bash
xdg-mime default md-reader.desktop text/markdown
```

之后在文件管理器里双击任意 `.md` 文件即可。也可以右键 → 属性 → 打开方式 → 选 MD Reader → 设为默认。

### 应用内操作

| 操作 | 快捷键 |
|---|---|
| 打开文件 | `Ctrl+O` |
| 刷新（重新读盘） | `Ctrl+R` |
| 导出 PDF | `Ctrl+P` |
| 页内搜索 | `Ctrl+F`（`Enter`/`Shift+Enter` 跳转，`Esc` 关闭） |
| 暗色模式 | `Ctrl+Shift+D` |
| 目录折叠/展开 | `Ctrl+B` |
| 阅读原文（可复制源文本） | `Ctrl+U` |
| 放大 / 缩小 | `Ctrl+=` / `Ctrl+-` |
| 实际大小 | `Ctrl+0` |
| 全屏 | `F11` |

## 卸载

```bash
sudo apt remove md-reader
```

## 从源码构建

需要 Node.js ≥ 18：

```bash
git clone git@github.com:EvanSong5525/md-reader.git
cd md-reader
npm install

# 开发模式（热启动）
npm start

# 打 Linux .deb
npm run build:linux
# 产物：dist/md-reader_<version>_amd64.deb

# 打 Windows .exe（需在 Windows 上执行；或在 Linux 上装 wine64 + mono-devel）
npm run build:win
# 产物：dist/md-reader-Setup-<version>.exe
```

## 自动发布（CI）

`.github/workflows/release.yml` 已配置：推送 `v*` tag 时，GitHub Actions 会同时在 `ubuntu-latest` 和 `windows-latest` 上构建，并自动上传到匹配的 Release。

```bash
# 发新版本
npm version patch        # 把 1.0.0 → 1.0.1，自动打 tag
git push && git push --tags
# 在 https://github.com/EvanSong5525/md-reader/actions 看构建进度
```

## 项目结构

```
md-reader/
├── main.js              # Electron 主进程：argv 解析、IPC、窗口、菜单
├── preload.js           # 暴露安全 API + marked 渲染
├── renderer.html        # 阅读视图样式（PDF 风格主题）
├── renderer.js          # 渲染流程、表格自动滚动包裹
├── build/
│   └── after-install.sh # .deb postinst：chmod chrome-sandbox + 刷新 MIME
├── icon.png             # 应用图标
└── package.json         # electron-builder 配置（fileAssociations、deb 元信息）
```

## License

MIT
