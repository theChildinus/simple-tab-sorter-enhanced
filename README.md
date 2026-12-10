<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a>
</p>

<p align="center">
  <img src="src/img/128.png" width="72" height="72" alt="">
</p>

<h1 align="center">Simple Tab Sorter 增强版</h1>

<p align="center">一键整理 Chrome 标签页，按域名加入已有分组，组内和组外分别排序。</p>

<p align="center">
  <a href="https://github.com/theChildinus/simple-tab-sorter-enhanced/releases/latest"><img src="https://img.shields.io/github/v/release/theChildinus/simple-tab-sorter-enhanced?label=Release&amp;color=2e734a" alt="最新版本"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest_V3-3367d6" alt="Chrome Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-59636e" alt="GPL-3.0"></a>
</p>

<p align="center">
  <strong><a href="https://github.com/theChildinus/simple-tab-sorter-enhanced/releases/download/v0.4.2.1/simple-tab-sorter-enhanced-v0.4.2.1.zip">下载 v0.4.2.1 安装包（ZIP）</a></strong>
  · <a href="#安装">安装说明</a>
  · <a href="#排序设置">排序设置</a>
  · <a href="https://github.com/theChildinus/simple-tab-sorter-enhanced/issues">反馈问题</a>
</p>

## 整理效果

假设你把 `go.dev` 的页面放进「开发」组，把 `pkg.go.dev` 的页面放进「文档」组。又打开三个页面后，点击工具栏图标，扩展就会按完整主机名归组，再按网址排序。

| 位置 | 整理前 | 整理后 |
| --- | --- | --- |
| 🟦 开发 | `go.dev/doc` | **`go.dev/blog`**<br>`go.dev/doc` |
| 🟩 文档 | `pkg.go.dev/os` | **`pkg.go.dev/io`**<br>`pkg.go.dev/os` |
| 未分组 | `pkg.go.dev/io`<br>`example.org`<br>`go.dev/blog` | `example.org` |

**只有一个分组匹配时才归组。** 如果两个组都有 `go.dev` 的页面，新开的 `go.dev/blog` 就会留在组外。扩展不会新建分组，也不会把已分组的标签页移到其他组。

## 安装

1. 下载页面顶部的 ZIP，解压到固定位置。安装后请保留这个文件夹。
2. 在 Chrome 地址栏输入 `chrome://extensions`，打开右上角的**开发者模式**。
3. 点击**加载已解压的扩展程序**，选择解压后包含 `manifest.json` 的 **`src` 文件夹**。
4. 打开 Chrome 的扩展程序菜单，固定 **Simple Tab Sorter 增强版**。需要整理时，点击工具栏图标即可。

每次点击只整理当前窗口。新开标签页时，扩展不会在后台自动移动它。

<details>
<summary>更新扩展或从原版切换</summary>

更新时，将新版文件解压到原来的位置，保持 `src` 路径一致，再到 `chrome://extensions` 点击扩展卡片上的「重新加载」。

如果已安装原版，先停用原版以保留设置。增强版使用独立的扩展 ID，首次使用时按网址排序。要切回原版，停用增强版并重新启用原版即可。切换版本不会撤销已完成的排序。

</details>

## 排序设置

右键点击工具栏图标，选择**选项**，修改后点击**保存**。新设置在下次整理时生效。

固定标签页位于最左侧，已有分组按组名排列，未分组的标签页排在最右侧。每个普通分组和组外区域分别按所选方式排序。

| 排序方式 | 排列规则 |
| --- | --- |
| 网址（默认） | 按主机名、路径、查询参数和片段排序，忽略协议和开头的 `www.`。 |
| 网页标题 | 按浏览器的语言规则比较标题。 |
| 自定义网站顺序 | 从左或从右看，先出现的网站排在该侧。同一网站内可保留原顺序，也可按网址排序。 |

<details>
<summary>域名怎么匹配？固定标签页和共享分组怎么处理？</summary>

- **域名匹配**只看 HTTP(S) 网页的完整主机名，忽略大小写、末尾的点、协议、端口和路径。归组时，`example.org`、`www.example.org` 和 `docs.example.org` 分别匹配。
- **固定标签页**不参与归组，默认保持原顺序。可在选项中开启「对固定标签页单独排序」。
- **Chrome 内部页和本地文件**只参与排序。
- **休眠标签页**可按原始网址归组。扩展通过设置中的休眠扩展 ID 识别相应页面。
- **共享分组**参与域名冲突判断。扩展会保留共享组的成员和组内顺序，不向其中添加标签页。

</details>

<details>
<summary>整理中断了怎么办？</summary>

如果 Chrome 拒绝移动标签页，弹窗会显示原因，已经完成的移动会保留。等标签页和分组位置稳定后，再点击一次图标即可重新整理。

</details>

## 权限与隐私

扩展在本机处理网址、标题和分组信息。Chrome 同步存储只保存扩展设置。

| 权限 | 用途 |
| --- | --- |
| `tabs` | 读取标签页的网址和标题，移动标签页并将其加入已有分组。 |
| `tabGroups` | 读取分组名称和共享状态，调整分组位置。 |
| `storage` | 保存排序偏好和休眠扩展 ID。 |

## 开发与贡献

直接加载仓库中的 `src` 目录即可运行。修改源码后，在扩展管理页点击「重新加载」。

以下命令在仓库根目录执行。单元测试只需 Node.js 20 或更高版本。可选的集成测试需要 Playwright 和配套 Chromium，会在独立的 Chrome for Testing 实例中使用临时配置和测试页面。

```sh
# 单元测试
node --test tests/*.test.cjs

# Chrome 集成测试（可选）
node tests/chrome.cjs

# 生成本地 ZIP 安装包
./package_for_web_store.sh
```

欢迎通过 [Issues](https://github.com/theChildinus/simple-tab-sorter-enhanced/issues) 提交问题或建议。报告排序问题时，请附上 Chrome 版本、扩展版本、排序设置和整理前后的标签页顺序。可以用示例域名替代私人网址。

## 致谢与许可

增强版于 2026 年 12 月 10 日基于 Peter White 的 [Simple Tab Sorter 0.4.2](https://github.com/pwhite2/simple-tab-sorter/tree/c0b56f545f3d6f32f0d04e782bdfbfc154a9ae9f) 修改，原版图标由 Logan White 设计。项目沿用 [GPL-3.0 许可证](LICENSE)。
