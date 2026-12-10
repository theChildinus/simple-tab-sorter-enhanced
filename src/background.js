'use strict';

// Simple Tab Sorter 增强版，基于 Peter White 的 0.4.2，2026-12-10。
const THE_MARVELLOUS_SUSPENDER_EXTENSION_ID = "noogafoofpebimajpfpamcfhoaifemoa";
const NO_GROUP = chrome.tabGroups.TAB_GROUP_ID_NONE;
let TAB_SUSPENDER_EXTENSION_ID = THE_MARVELLOUS_SUSPENDER_EXTENSION_ID;
let SUSPENDED_PREFIX = 'chrome-extension://' + TAB_SUSPENDER_EXTENSION_ID + '/suspended.html#';
let sorting = false;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type !== 'click_event' || !Number.isInteger(request.windowId) || request.windowId < 0) return;
    if (sorting) {
        sendResponse({error: '已有窗口正在整理，请稍后再试。'});
        return;
    }
    sorting = true;
    sortTabGroups(request.windowId)
        .finally(() => { sorting = false; })
        .then(() => sendResponse({ok: true}), error => sendResponse({error: error.message}));
    return true;
});

function isSuspended(tab) {
    return Boolean(tab.url?.startsWith(SUSPENDED_PREFIX));
}

function tabToUrl(tab, groupSuspendedTabs) {
    let url = tab.pendingUrl || tab.url;
    if (!groupSuspendedTabs && !tab.pendingUrl && isSuspended(tab)) {
        const params = new URLSearchParams(tab.url.slice(SUSPENDED_PREFIX.length));
        url = params.get('uri') || url;
    }
    // Chrome may not have a usable URL yet. A blank page cannot match a domain.
    try {
        return new URL(url);
    } catch {
        return new URL('about:blank');
    }
}

function hostname(tab) {
    const url = tabToUrl(tab, false);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return url.hostname.replace(/\.$/, '');
}

// Only tabs that were already grouped provide evidence. A second distinct
// group permanently makes this hostname ambiguous for the current pass.
function planAssignments(tabs, groups) {
    const owners = new Map();
    for (const tab of tabs) {
        if (tab.pinned || tab.groupId === NO_GROUP) continue;
        const host = hostname(tab);
        if (!host) continue;
        if (!owners.has(host)) owners.set(host, tab.groupId);
        else if (owners.get(host) !== tab.groupId) owners.set(host, null);
    }

    // Avoid exposing URLs to collaborators through a shared tab group.
    const targets = new Set(groups.filter(group => !group.shared).map(group => group.id));
    const assignments = new Map();
    for (const tab of tabs) {
        if (tab.pinned || tab.groupId !== NO_GROUP) continue;
        const id = owners.get(hostname(tab));
        if (!targets.has(id)) continue;
        if (!assignments.has(id)) assignments.set(id, []);
        assignments.get(id).push(tab.id);
    }
    return assignments;
}

async function sortTabGroups(windowId) {
    const settings = await chrome.storage.sync.get({
        sortBy: 'url',
        groupFrom: 'leftToRight',
        preserveOrderWithinGroups: true,
        groupSuspendedTabs: false,
        tabSuspenderExtensionId: THE_MARVELLOUS_SUSPENDER_EXTENSION_ID,
        sortPinnedTabs: false
    });
    TAB_SUSPENDER_EXTENSION_ID = settings.tabSuspenderExtensionId;
    SUSPENDED_PREFIX = 'chrome-extension://' + TAB_SUSPENDER_EXTENSION_ID + '/suspended.html#';

    const groups = await chrome.tabGroups.query({windowId});
    const tabs = await chrome.tabs.query({windowId});
    const assignments = planAssignments(tabs, groups);
    for (const [groupId, tabIds] of assignments) {
        // A previous API call may have yielded while a tab was moved or closed.
        const current = await chrome.tabs.query({windowId});
        const eligible = new Set(planAssignments(current, groups).get(groupId));
        const ids = tabIds.filter(id => eligible.has(id));
        if (ids.length) await chrome.tabs.group({groupId, tabIds: ids});
    }

    const pinned = await chrome.tabs.query({windowId, pinned: true});
    if (settings.sortPinnedTabs) await sortTabs(pinned, settings);

    // Each move changes the indices of the remaining groups. Pack them from
    // left to right, and only move tabs within their own contiguous range.
    let index = pinned.length;
    groups.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    for (const group of groups) {
        const members = await chrome.tabs.query({windowId, groupId: group.id});
        if (!members.length) continue;
        if (members[0].index < index) throw new Error('分组位置已变化，请重新整理。');
        if (!group.shared) await sortTabs(members, settings);
        if (members[0].index !== index) await chrome.tabGroups.move(group.id, {index});
        index += members.length;
    }
    const loose = await chrome.tabs.query({windowId, pinned: false, groupId: NO_GROUP});
    await sortTabs(loose, settings);
}

async function sortTabs(tabs, settings) {
    if (tabs.length < 2) return;
    const start = tabs[0].index;
    if (tabs.some((tab, i) => tab.index !== start + i)) {
        throw new Error('标签页位置已变化，请重新整理。');
    }
    const ordered = tabs.slice();
    if (settings.sortBy === 'custom') {
        sortByCustom(ordered, settings.groupFrom, settings.groupSuspendedTabs, settings.preserveOrderWithinGroups, settings.sortPinnedTabs);
    } else {
        sortByTitleOrUrl(ordered, settings.sortBy, settings.groupSuspendedTabs, settings.sortPinnedTabs);
    }
    if (ordered.some((tab, i) => tab.id !== tabs[i].id)) {
        await chrome.tabs.move(ordered.map(tab => tab.id), {index: start});
    }
}

// Populate tab group ordering Map...
function updateTabGroupMap(tabGroupMap, tab, sortBy, groupSuspendedTabs) {
    if (sortBy == "title") {
        if (!tabGroupMap.has(tab.title)) tabGroupMap.set(tab.title, tabGroupMap.size);
    } else {
        // sortBy "url" and "custom" group tabs by URL().host...
        var urlParser = tabToUrl(tab, groupSuspendedTabs);
        var host = urlParser.host;

        if (!tabGroupMap.has(host)) {
            tabGroupMap.set(host, tabGroupMap.size)
        }
    }
}

// Sorting strictly by URL may seem simpler, but I want to exclude protocol and leading "www." from the sort criteria...
function compareByUrlComponents(urlA, urlB) {
    var keyA = urlA.hostname.replace(/^www\./i, "") + urlA.pathname + urlA.search + urlA.hash;
    var keyB = urlB.hostname.replace(/^www\./i, "") + urlB.pathname + urlB.search + urlB.hash;

    return keyA.localeCompare(keyB);
}

// Group suspended tabs to left side if 'groupSuspendedTabs' is checked in settings
function sortByTitleOrUrl(tabs, sortBy, groupSuspendedTabs, sortPinnedTabs) {
    // Group suspended tabs to the left, using comparator for unsuspended tabs.
    tabs.sort(function (a, b) {

        if (sortBy == "title") {
            return _titleComparator(a, b, groupSuspendedTabs, sortPinnedTabs);
        } else {
            return _urlComparator(a, b, groupSuspendedTabs, sortPinnedTabs);
        }
    });

    // Shift suspended tabs left (if groupSuspendedTabs == true). Otherwise, sort by title in the browser's current locale.
    function _titleComparator(a, b, groupSuspendedTabs, sortPinnedTabs) {

        // Fix for Issue #6 - Option to exclude pinned tabs in the sort action (excluded by default now)
        if (!sortPinnedTabs && (a.pinned || b.pinned)) {
            return 0;
        }

        if (groupSuspendedTabs) {
            if (isSuspended(a) && !isSuspended(b)) return -1;
            if (!isSuspended(a) && isSuspended(b)) return 1;
        }
        return a.title.localeCompare(b.title);
    }

    // Shift suspended tabs left (if groupSuspendedTabs == true). Otherwise, sort by URL in the browser's current locale.
    function _urlComparator(a, b, groupSuspendedTabs, sortPinnedTabs) {

        if (!sortPinnedTabs && (a.pinned || b.pinned)) {
            return 0;
        }

        // Shift suspended tabs left...
        if (groupSuspendedTabs) {
            if (isSuspended(a) && !isSuspended(b)) return -1;
            if (!isSuspended(a) && isSuspended(b)) return 1;
        }

        var urlA = tabToUrl(a, groupSuspendedTabs);
        var urlB = tabToUrl(b, groupSuspendedTabs);

        return compareByUrlComponents(urlA, urlB);
    }
}

// Sort by URL as defined by the configured extension settings
function sortByCustom(tabs, groupFrom, groupSuspendedTabs, preserveOrderWithinGroups, sortPinnedTabs) {
    var tabGroupMap = new Map();
    var left = 0, suspendedTabCount = 0, right = tabs.length;

    // Group tabs from leftToRight or rightToLeft as configured in settings...
    if (groupFrom == "leftToRight") {
        // Ensures that suspended tabs will be shifted to the left side of browser if 'groupSuspendedTabs' is checked in settings
        if (groupSuspendedTabs) {
            tabGroupMap.set(TAB_SUSPENDER_EXTENSION_ID, 0);
        }
        while (left !== right) {
            if (isSuspended(tabs[left])) {
                suspendedTabCount += 1;
            }
            updateTabGroupMap(tabGroupMap, tabs[left], "custom", groupSuspendedTabs);
            left += 1;
        }
    } else {
        while (left !== right) {
            right -= 1;
            if (isSuspended(tabs[right])) {
                suspendedTabCount += 1;
            }
            updateTabGroupMap(tabGroupMap, tabs[right], "custom", groupSuspendedTabs);
        }
        // Ensures that suspended tabs will be shifted to the left side of browser if 'groupSuspendedTabs' is checked in settings
        if (groupSuspendedTabs) {
            tabGroupMap.set(TAB_SUSPENDER_EXTENSION_ID, tabGroupMap.size);
        }
    }

    tabs.sort(function (a, b) {
        return _customSortComparator(a, b, groupSuspendedTabs, sortPinnedTabs);
    });

    // Support independent subsorting of suspended tabs if 'groupSuspendedTabs' is checked in settings
    if (groupSuspendedTabs) {
        // Repopulate tabGroupMap, ignoring "groupSuspendedTabs" (so they're not all in the same bucket), to get the subsort right...
        tabGroupMap.clear();
        left = 0, right = suspendedTabCount;
        // Shift suspended tabs to far left of page if keeping them grouped...
        if (groupFrom == "leftToRight") {
            while (left !== right) {
                updateTabGroupMap(tabGroupMap, tabs[left], "custom", false);
                left += 1;
            }
        } else {
            while (left !== right) {
                right -= 1;
                updateTabGroupMap(tabGroupMap, tabs[right], "custom", false);
            }
        }

        var suspendedTabs = tabs.slice(0, suspendedTabCount).sort(function (a, b) { return _customSortComparator(a, b, false); });
        var postSorted = tabs.slice(suspendedTabCount);
        tabs.length = 0;
        tabs.push.apply(tabs, suspendedTabs.concat(postSorted));
    }

    function _customSortComparator(a, b, groupSuspendedTabs, sortPinnedTabs) {
        if (!sortPinnedTabs && (a.pinned || b.pinned)) {
            return 0;
        }

        // Shift suspended tabs left...
        if (groupSuspendedTabs) {
            if (isSuspended(a) && !isSuspended(b)) return -1;
            if (!isSuspended(a) && isSuspended(b)) return 1;
        }

        // Subsort by URL...
        let urlA = tabToUrl(a, groupSuspendedTabs);
        let urlB = tabToUrl(b, groupSuspendedTabs);

        var groupPosA = tabGroupMap.get(urlA.host);
        var groupPosB = tabGroupMap.get(urlB.host);

        if (groupFrom == "leftToRight") {
            if (groupPosA < groupPosB) return -1;
            if (groupPosA > groupPosB) return 1;
        } else {
            if (groupPosA < groupPosB) return 1;
            if (groupPosA > groupPosB) return -1;
        }

        // Subsort tabs within groups unless we're subsorting suspended tabs && 'preserveOrderWithinGroups' is specified in user options
        if (!groupSuspendedTabs && !preserveOrderWithinGroups) {
            return compareByUrlComponents(urlA, urlB);
        }
        return 0;
    }
}
