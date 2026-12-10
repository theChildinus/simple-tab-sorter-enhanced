<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong>
</p>

<p align="center">
  <img src="src/img/128.png" width="72" height="72" alt="">
</p>

<h1 align="center">Simple Tab Sorter Enhanced</h1>

<p align="center">Organize Chrome tabs in one click. Match tabs to existing groups by hostname, then sort each group separately.</p>

<p align="center">
  <a href="https://github.com/theChildinus/simple-tab-sorter-enhanced/releases/latest"><img src="https://img.shields.io/github/v/release/theChildinus/simple-tab-sorter-enhanced?label=Release&amp;color=2e734a" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest_V3-3367d6" alt="Chrome Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-59636e" alt="GPL-3.0"></a>
</p>

<p align="center">
  <strong><a href="https://github.com/theChildinus/simple-tab-sorter-enhanced/releases/download/v0.4.2.1/simple-tab-sorter-enhanced-v0.4.2.1.zip">Download v0.4.2.1 (ZIP)</a></strong>
  · <a href="#installation">Installation</a>
  · <a href="#sorting-options">Sorting options</a>
  · <a href="https://github.com/theChildinus/simple-tab-sorter-enhanced/issues">Report an issue</a>
</p>

## Before and after

Your **Dev** group has a tab from `go.dev` and **Docs** has one from `pkg.go.dev`. Open three more tabs outside those groups, then click the toolbar icon. Two tabs join their matching groups, and `example.org` stays ungrouped.

| Tabs | Before | After |
| --- | --- | --- |
| 🟦 Dev | `go.dev/doc` | **`go.dev/blog`**<br>`go.dev/doc` |
| 🟩 Docs | `pkg.go.dev/os` | **`pkg.go.dev/io`**<br>`pkg.go.dev/os` |
| Other | `pkg.go.dev/io`<br>`example.org`<br>`go.dev/blog` | `example.org` |

**A tab joins a group only when exactly one group matches.** If both groups already contain a page from `go.dev`, a new `go.dev/blog` tab stays ungrouped. The extension keeps tabs in their existing groups and never creates new groups.

## Installation

1. Download the ZIP above and extract it to a permanent location. Chrome loads the extension from this folder, so keep it in place.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode** in the upper right.
3. Click **Load unpacked** and select the extracted **`src` folder** containing `manifest.json`.
4. Open Chrome’s **Extensions** menu and pin **Simple Tab Sorter 增强版**. This is the name Chrome displays for the enhanced edition.

Click the toolbar icon whenever you want to sort the current window. New tabs stay where you open them until you click again.

<details>
<summary>Updating or switching from the original extension</summary>

To update, extract the new release to the same location so the path to `src` stays the same. Open `chrome://extensions` and click **Reload** on the extension card.

If you use the original Simple Tab Sorter, disable it first to keep its settings. The enhanced edition has its own extension ID and defaults to sorting by URL. To switch back, disable the enhanced edition and re-enable the original. Switching versions does not undo previous tab moves.

</details>

## Sorting options

Right-click the toolbar icon and choose **Options**. The settings page is in Chinese. Use the labels below to choose a sorting mode, then click **保存** (Save). Your changes apply the next time you sort.

Pinned tabs stay on the left, followed by groups sorted by name. Ungrouped tabs appear on the right. The extension sorts each non-shared group and the ungrouped tabs independently.

| Mode | Label in settings | How it works |
| --- | --- | --- |
| URL (default) | 网址（URL） | Compares the hostname, path, query, and fragment. Ignores the protocol and leading `www.`. |
| Page title | 网页标题 | Compares titles using your browser’s language settings. |
| Custom site order | 自定义网站顺序 | Orders sites by their first appearance from the left or right. Within a site, keep the current order or sort by URL. |

For custom ordering, choose **从左到右** (left to right) or **从右到左** (right to left). Keep **保留同一网站内的标签页顺序** checked to preserve the order of tabs from the same site.

<details>
<summary>How do hostname matching, pinned tabs, and shared groups work?</summary>

- **Hostname matching** uses the full hostname of HTTP and HTTPS pages. It ignores case, a trailing dot, protocol, port, and path. For grouping, `example.org`, `www.example.org`, and `docs.example.org` are three distinct hosts.
- **Pinned tabs** stay outside groups and keep their order by default. Enable **对固定标签页单独排序** to sort them separately.
- **Chrome pages and local files** participate in sorting only.
- **Suspended tabs** can join groups based on their original URLs. The extension uses the suspender ID in **休眠扩展 ID** to recognize suspended pages.
- **Shared groups** count when checking whether a hostname appears in multiple groups. The extension leaves their membership and internal tab order intact.

</details>

<details>
<summary>What if sorting stops halfway through?</summary>

If Chrome rejects a move, the popup shows the error. Completed moves stay in effect. Wait for the tabs and groups to stop moving, then click the toolbar icon to try again.

</details>

## Permissions and privacy

The extension processes URLs, page titles, and group information locally. It saves only extension preferences in Chrome’s sync storage.

| Permission | Purpose |
| --- | --- |
| `tabs` | Read URLs and titles, move tabs, and add them to existing groups. |
| `tabGroups` | Read group names and sharing status, and move groups. |
| `storage` | Save sorting preferences and the tab suspender extension ID. |

## Development and contributions

Load the repository’s `src` folder as an unpacked extension. After editing the source, click **Reload** on the extension card in `chrome://extensions`.

Run the following commands from the repository root. Unit tests require only Node.js 20 or later. The optional integration test requires Playwright and its matching Chromium build. It launches Chrome for Testing with a temporary profile and isolated test pages.

```sh
# Run the unit tests
node --test tests/*.test.cjs

# Run the optional Chrome integration test
node tests/chrome.cjs

# Build a local ZIP
./package_for_web_store.sh
```

[Open an issue](https://github.com/theChildinus/simple-tab-sorter-enhanced/issues) to report a bug or suggest a feature. For sorting issues, include your Chrome and extension versions, sorting preferences, and the tab order before and after sorting. Feel free to replace private URLs with example domains.

## Credits and license

This edition is based on Peter White’s [Simple Tab Sorter 0.4.2](https://github.com/pwhite2/simple-tab-sorter/tree/c0b56f545f3d6f32f0d04e782bdfbfc154a9ae9f), with modifications made on December 10, 2026. Logan White designed the original icon. The project is licensed under [GPL-3.0](LICENSE).
