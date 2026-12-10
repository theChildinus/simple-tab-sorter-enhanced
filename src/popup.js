// Simple Tab Sorter 增强版，2026-12-10。以点击图标的窗口为准。
async function run() {
    try {
        const {id: windowId} = await chrome.windows.getCurrent();
        const result = await chrome.runtime.sendMessage({type: 'click_event', windowId});
        if (!result?.ok) throw new Error(result?.error || '扩展未返回结果。');
        window.close();
    } catch (error) {
        document.getElementById('status').textContent = '整理中断，部分标签页可能已移动。' + error.message;
    }
}
run();
