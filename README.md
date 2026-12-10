# Simple Tab Sorter 增强版

在 Chrome 中先建好分组，点击一次扩展图标，未分组的网页就会按完整主机名加入当前窗口内唯一匹配的已有分组。扩展保留已分组标签页的归属，并分别排序组内和组外的标签页。它不会新建分组，也不会在后台持续整理。

## 安装

1. 打开 `chrome://extensions`。如果已安装原版，先关闭原版开关以保留原设置。
2. 启用「开发者模式」，点击「加载已解压的扩展程序」，选择本项目的 `src` 文件夹。使用 ZIP 时先解压，选择其中包含 `manifest.json` 的 `src` 文件夹。
3. 在扩展菜单中固定「Simple Tab Sorter 增强版」，点击它即可整理。右键图标打开「选项」设置排序方式。增强版有独立的扩展 ID，默认按网址排序，不会继承原版配置。

保留已加载的文件夹。修改源码后在扩展管理页点击「重新加载」。如果要切回原版，关闭增强版，再启用原版。切换版本不会撤销已经执行的排序。

## 匹配和排序

假设“开发”组有 `github.com/a`，而“阅读”组有 `docs.github.com/b`。

| 组外的标签页 | 点击后的结果 |
| --- | --- |
| `https://github.com/c` | 加入“开发” |
| `https://docs.github.com/d` | 加入“阅读” |
| `https://example.org/a` 和 `https://example.org/b` | 都留在组外，参与组外排序 |
| 两个组都有 `github.com` 时再打开的 GitHub 页面 | 留在组外 |

- 只匹配 HTTP(S) 网页的完整主机名，忽略大小写、末尾的点、协议和端口。不同子域名独立匹配，包括 `www`。可识别配置过的休眠扩展所保存的原始地址。
- 固定标签页不参与归组，默认不移动。Chrome 内部页和本地文件只参与排序。共享组参与域名冲突检查，但不接收标签页，也不做组内排序。
- 沿用原版的组名顺序、网址、标题和自定义网站排序。普通分组各自排序，余下的标签页排在分组右侧并独立排序。整理期间若 Chrome 拒绝移动，弹窗会提示错误。已完成的操作会保留。
- 权限沿用原版的 `tabs`、`tabGroups` 和 `storage`。在本地处理页面信息，仅将排序偏好写入 Chrome 扩展同步存储。

## 开发与验证

- 用 Node.js 20 或更新版本运行 `node --test tests/*.test.cjs`，无需安装依赖。
- 可选的浏览器集成测试使用 Playwright 和 Chrome for Testing。在 Node 能解析 `playwright` 且已安装对应 Chromium 的环境运行 `node tests/chrome.cjs`。脚本使用隔离的临时配置和测试页面。
- 运行 `./package_for_web_store.sh` 在本地生成源码 ZIP，不上传商店。

2026-12-10 修改自 Peter White 的 [Simple Tab Sorter 0.4.2](https://github.com/pwhite2/simple-tab-sorter/tree/c0b56f545f3d6f32f0d04e782bdfbfc154a9ae9f)，原版图标由 Logan White 设计。沿用 [GPL-3.0](LICENSE)。
