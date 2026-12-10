const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../src/background.js'), 'utf8');
const tab = (id, url, groupId = -1, extra = {}) =>
    ({id, url, groupId, windowId: 7, pinned: false, title: String(id), ...extra});

// Model Chrome's index changes, non-atomic API calls, and contiguous groups.
// There is deliberately no API to create, ungroup, close, or rename anything.
function windowModel(rows, groups, settings = {}) {
    let listener;
    const calls = [];
    const live = rows.slice();
    const snapshot = () => live.map((t, index) => ({...t, index}));
    function checkWindow(id) {
        assert.equal(id, 7);
    }
    function extract(ids) {
        return ids.map(id => {
            const i = live.findIndex(t => t.id === id);
            assert.notEqual(i, -1);
            return live.splice(i, 1)[0];
        });
    }
    const chrome = {
        runtime: {onMessage: {addListener(fn) { listener = fn; }}},
        storage: {sync: {async get(defaults) { return {...defaults, ...settings}; }}},
        tabGroups: {
            TAB_GROUP_ID_NONE: -1,
            async query({windowId}) {
                checkWindow(windowId);
                return groups.map(g => ({...g, windowId}));
            },
            async move(id, {index}) {
                calls.push(['group-move', id, index]);
                const members = extract(live.filter(t => t.groupId === id).map(t => t.id));
                assert.ok(members.length);
                assert.ok(index === 0 || live[index - 1].groupId !== live[index]?.groupId ||
                    live[index - 1].groupId === -1, 'cannot split a different group');
                live.splice(index, 0, ...members);
            }
        },
        tabs: {
            async query(filter) {
                checkWindow(filter.windowId);
                return snapshot().filter(t => Object.entries(filter).every(([k, v]) => t[k] === v));
            },
            async group({groupId, tabIds}) {
                assert.ok(groups.some(g => g.id === groupId && !g.shared), 'target must already exist');
                calls.push(['join', groupId, Array.from(tabIds)]);
                const incoming = extract(Array.from(tabIds));
                for (const t of incoming) {
                    assert.equal(t.groupId, -1, 'must preserve existing group membership');
                    assert.equal(t.pinned, false);
                    t.groupId = groupId;
                }
                const last = live.findLastIndex(t => t.groupId === groupId);
                assert.ok(last >= 0);
                live.splice(last + 1, 0, ...incoming);
                return groupId;
            },
            async move(ids, {index}) {
                calls.push(['sort', Array.from(ids), index]);
                for (const id of ids) {
                    const target = live[index];
                    const [item] = extract([id]);
                    assert.equal(item.groupId, target.groupId, 'cannot sort across a group boundary');
                    assert.equal(item.pinned, target.pinned);
                    live.splice(index++, 0, item);
                }
            }
        }
    };
    const sandbox = {chrome, URL, URLSearchParams};
    vm.runInNewContext(source, sandbox);
    const click = () => new Promise(resolve => listener({type: 'click_event', windowId: 7}, {}, resolve));
    async function run() {
        const result = await click();
        assert.ok(result.ok, result.error);
    }
    return {run, click, calls, chrome, live, ids: () => live.map(t => t.id)};
}

test('join only unambiguous hosts, sort each block independently, repeat without more moves', async () => {
    const model = windowModel([
        tab(1, 'https://a.test/pin', -1, {pinned: true}),
        tab(2, 'https://z.test/2'),
        tab(3, 'https://a.test/3', 0),
        tab(4, 'https://a.test/1', 0),
        tab(5, 'https://both.test/c', 0),
        tab(6, 'https://loose.test/z'),
        tab(7, 'https://both.test/b', 22),
        tab(8, 'https://z.test/3', 22),
        tab(9, 'https://both.test/a', 22),
        tab(10, 'https://both.test/d'),
        tab(11, 'http://A.test:8080/2'),
        tab(12, 'https://loose.test/a'),
        tab(13, 'https://z.test/1')
    ], [{id: 0, title: 'Work'}, {id: 22, title: 'Dev', collapsed: true}]);
    await model.run();
    assert.deepEqual(model.calls.filter(c => c[0] === 'join'), [['join', 22, [2, 13]], ['join', 0, [11]]]);
    assert.deepEqual(model.ids(), [1, 9, 7, 13, 2, 8, 4, 11, 3, 5, 10, 12, 6]);
    assert.deepEqual(model.live.map(t => t.groupId), [-1, 22, 22, 22, 22, 22, 0, 0, 0, 0, -1, -1, -1]);
    model.calls.length = 0;
    await model.run();
    assert.deepEqual(model.calls, []);
});

test('same site with no group stays loose, even when multiple pages are open', async () => {
    const model = windowModel([tab(1, 'https://example.com/z'), tab(2, 'https://example.com/a')], []);
    await model.run();
    assert.deepEqual(model.ids(), [2, 1]);
    assert.deepEqual(model.live.map(t => t.groupId), [-1, -1]);
});

test('exact host only, excluding special URLs, shared groups, and ambiguous hosts', async () => {
    const model = windowModel([
        tab(1, 'https://oe.example.com', 3),
        tab(2, 'chrome://settings/', 3),
        tab(3, 'file:///local', 3),
        tab(4, 'https://team.test/', 4),
        tab(5, 'https://cooper.example.com/'),
        tab(6, 'https://example.com/'),
        tab(7, 'https://www.oe.example.com/'),
        tab(8, 'chrome://settings/appearance'), tab(9, 'file:///other'),
        tab(10, 'https://team.test/p'), tab(11, 'invalid URL'), tab(12, undefined),
        tab(13, 'https://oe.example.com./page')
    ], [{id: 3}, {id: 4, title: 'Team', shared: true}]);
    await model.run();
    assert.deepEqual(model.calls.filter(c => c[0] === 'join'), [['join', 3, [13]]]);
    assert.equal(model.live.filter(t => t.groupId === -1).length, 8);
});

test('use the original URL only for a recognized suspender, and honor pending navigations', async () => {
    const model = windowModel([
        tab(1, 'https://repo.test/z', 1),
        tab(2, 'chrome-extension://test/suspended.html#ttl=Repo&uri=https%3A%2F%2Frepo.test%2Fa'),
        tab(3, 'https://different.test/long-path?x=1&uri=https://repo.test/'),
        tab(4, 'about:blank', -1, {pendingUrl: 'https://repo.test/b'})
    ], [{id: 1}], {tabSuspenderExtensionId: 'test'});
    await model.run();
    assert.deepEqual(model.ids(), [2, 4, 1, 3]);
    assert.equal(model.live.at(-1).groupId, -1);
});

test('title sort and pinned-tab opt-in apply within separate ranges', async () => {
    const model = windowModel([
        tab(1, 'https://a.test', -1, {pinned: true, title: 'Z'}),
        tab(2, 'https://b.test', -1, {pinned: true, title: 'A'}),
        tab(3, 'https://a.test/a', 5, {title: 'Z'}),
        tab(4, 'https://a.test/z', -1, {title: 'A'}),
        tab(5, 'https://b.test/a', -1, {title: 'Z'}),
        tab(6, 'https://b.test/z', -1, {title: 'A'})
    ], [{id: 5}], {sortBy: 'title', sortPinnedTabs: true});
    await model.run();
    assert.deepEqual(model.ids(), [2, 1, 4, 3, 6, 5]);
});

test('custom site order still works in both directions', async () => {
    for (const [groupFrom, expected] of [['leftToRight', [1, 3, 2]], ['rightToLeft', [2, 1, 3]]]) {
        const model = windowModel([
            tab(1, 'https://x.test/z'), tab(2, 'https://y.test'), tab(3, 'https://x.test/a')
        ], [], {sortBy: 'custom', groupFrom, preserveOrderWithinGroups: true});
        await model.run();
        assert.deepEqual(model.ids(), expected);
    }
});

test('do not steal a tab manually moved while the previous batch was running', async () => {
    const model = windowModel([
        tab(1, 'https://a.test', 1), tab(2, 'https://b.test', 2),
        tab(3, 'https://a.test/2'), tab(4, 'https://b.test/2')
    ], [{id: 1}, {id: 2}]);
    const join = model.chrome.tabs.group;
    model.chrome.tabs.group = async args => {
        await join(args);
        const moved = model.live.pop();
        moved.groupId = 1;
        model.live.splice(1, 0, moved);
    };
    await model.run();
    assert.deepEqual(model.calls.filter(c => c[0] === 'join'), [['join', 1, [3]]]);
    assert.equal(model.live.find(t => t.id === 4).groupId, 1);
});

test('reject overlapping clicks and report Chrome errors without creating a replacement group', async () => {
    const model = windowModel([tab(1, 'https://a.test', 8), tab(2, 'https://a.test')], [{id: 8}]);
    const join = model.chrome.tabs.group;
    model.chrome.tabs.group = async () => { throw new Error('Group closed'); };
    const first = model.click();
    assert.match((await model.click()).error, /正在整理/);
    assert.match((await first).error, /Group closed/);
    model.chrome.tabs.group = join;
    await model.run();
    assert.equal(model.live[1].groupId, 8);
});
