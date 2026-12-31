const { host_permissions: hosts, homepage_url: site } = chrome.runtime.getManifest()
export { site }

export async function findRoom() {
  const tabs = await chrome.tabs.query({ url: hosts })
  const results = await Promise.all(tabs.map(async tab => {
    try {
      const room = await chrome.tabs.sendMessage(tab.id, { type: 'status' }, { frameId: 0 })
      return room && { ...room, tabId: tab.id }
    } catch {
      // A room tab opened before installation may have no content script yet.
      if (!tab.url) return
      const url = new URL(tab.url)
      if (url.searchParams.has('room') || /^\/room\/[^/]+\/?$/i.test(url.pathname)) return { state: 'reload' }
    }
  }))

  const rooms = results.filter(Boolean)
  if (rooms.length > 1) return { state: 'multiple' }
  return rooms[0] ?? { state: 'idle' }
}

export function sameRoom(a, b) {
  return a.tabId === b.tabId && a.session === b.session && a.state === b.state
}
