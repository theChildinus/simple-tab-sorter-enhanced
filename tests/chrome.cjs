// Optional integration check. Playwright supplies a fresh temporary profile.
// Never connect to the user's browser, and serve all fixture pages in memory.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

async function verify() {
    const src = path.resolve(__dirname, '../src');
    const context = await chromium.launchPersistentContext('', {
        headless: true,
        channel: 'chromium',
        args: ['--disable-extensions-except=' + src, '--load-extension=' + src,
            '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND']
    });
    try {
        await context.route(/^https?:/, route => {
            const url = new URL(route.request().url());
            if (!url.hostname.endsWith('.test')) return route.abort();
            return route.fulfill({contentType: 'text/html', body: '<title>' + url.pathname.slice(1) + '</title>'});
        });
        const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', {timeout: 10000});
        const options = context.pages()[0];
        await options.goto(new URL('options.html', worker.url()).href);
        console.log(await options.evaluate(() => [navigator.userAgent, chrome.runtime.getManifest().name, chrome.runtime.getManifest().version]));
        const sites = ['pin.test/p', 'x.test/b', 'x.test/z', 'both.test/c', 'x.test/a',
                    'loose.test/z', 'y.test/c', 'both.test/a', 'y.test/a',
                    'both.test/b', 'loose.test/a', 'y.test/b', 'x.test/d'];
        for (const site of sites) {
            const page = await context.newPage();
            await page.goto('https://' + site);
            assert.equal(await page.title(), site.split('/')[1]);
        }
        await options.bringToFront();
        const setup = await options.evaluate(async () => {
            const {id: windowId} = await chrome.windows.getCurrent();
            const other = await chrome.windows.create({url: 'about:blank', focused: false});
            const ids = {};
            for (const tab of await chrome.tabs.query({windowId})) {
                if (tab.url.startsWith('https://')) ids[tab.url.slice(8)] = tab.id;
            }
            await chrome.tabs.update(ids['pin.test/p'], {pinned: true});
            const x = await chrome.tabs.group({tabIds: [ids['x.test/z'], ids['both.test/c'], ids['x.test/a']]});
            const y = await chrome.tabs.group({tabIds: [ids['y.test/c'], ids['both.test/a'], ids['y.test/a']]});
            await chrome.tabGroups.update(x, {title: 'Work', color: 'red', collapsed: true});
            await chrome.tabGroups.update(y, {title: 'Dev', color: 'blue'});
            const control = await chrome.tabs.create({windowId: other.id, url: 'https://x.test/control', active: false});
            return {windowId, x, y, ids, control: control.id, other: other.id, settings: (await chrome.tabs.getCurrent()).id};
        });
        const {x, y, ids, settings} = setup;
        const read = () => options.evaluate(async ({windowId, control}) => ({
            tabs: (await chrome.tabs.query({windowId})).map(t => [t.id, t.groupId, t.pinned]),
            groups: (await chrome.tabGroups.query({windowId})).map(g => [g.id, g.title, g.color, g.collapsed]).sort(),
            control: await chrome.tabs.get(control)
        }), setup);
        const run = async () => {
            const result = await options.evaluate(windowId => chrome.runtime.sendMessage({type: 'click_event', windowId}), setup.windowId);
            assert.equal(result?.ok, true, result?.error);
        };
        const before = await read();
        await run();
        const after = await read();
        const expected = [
            [ids['pin.test/p'], -1, true],
            ...['both.test/a', 'y.test/a', 'y.test/b', 'y.test/c'].map(s => [ids[s], y, false]),
            ...['both.test/c', 'x.test/a', 'x.test/b', 'x.test/d', 'x.test/z'].map(s => [ids[s], x, false]),
            ...['both.test/b', 'loose.test/a', 'loose.test/z'].map(s => [ids[s], -1, false])
        ];
        assert.deepEqual(after.tabs.filter(t => t[0] !== settings), expected);
        assert.deepEqual(after.groups, before.groups);
        assert.equal(after.control.groupId, -1);
        assert.equal(after.control.windowId, setup.other);
        assert.equal(after.control.index, before.control.index);
        await run();
        assert.deepEqual((await read()).tabs, after.tabs);
        console.log('PASS  grouping, conflicts, individual sorts, pins, metadata, second window, repeat click');
        await options.locator('#sortBy').selectOption('title');
        await options.locator('#save').click({timeout: 3000});
        await options.locator('#status.visible').waitFor({timeout: 3000});
        await options.reload();
        await options.waitForFunction(() => document.getElementById('sortBy').value === 'title', null, {timeout: 3000});
        await run();
        const byTitle = await read();
        assert.deepEqual(byTitle.tabs.filter(t => t[1] === x).map(t => t[0]),
            ['x.test/a', 'x.test/b', 'both.test/c', 'x.test/d', 'x.test/z'].map(s => ids[s]));
        assert.deepEqual(byTitle.groups, before.groups);
        console.log('PASS  save and restore options, then sort by title');

        const extra = await context.newPage();
        await extra.goto('https://y.test/d');
        await options.bringToFront();
        const candidate = await options.evaluate(async id =>
            (await chrome.tabs.query({windowId: id})).find(t => t.url === 'https://y.test/d'), setup.windowId);
        assert.equal(candidate.groupId, -1);
        await options.evaluate(id => chrome.action.openPopup({windowId: id}), setup.windowId);
        await options.waitForFunction(async ({id, groupId}) =>
            (await chrome.tabs.get(id)).groupId === groupId, {id: candidate.id, groupId: y}, {timeout: 4000});
        console.log('PASS  Chrome action popup grouped the new tab');
    } finally {
        await context.close();
    }
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
