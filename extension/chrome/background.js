import { findRoom, sameRoom } from './rooms.js'
import { commandName, getBinding } from './shortcut.js'

let lastPress = 0
let busy = false

async function toggle(expected, source, shortcut) {
  const now = Date.now()
  const elapsed = now - lastPress
  lastPress = now
  // A DOM fallback and a native command can refer to the same press.
  if (busy || elapsed < 150) return false
  busy = true
  try {
    if (source === 'fallback' && (!shortcut || (await getBinding()).shortcut !== shortcut)) return false
    const room = await findRoom()
    if (expected && !sameRoom(expected, room)) return false
    const { state, session, tabId } = room
    if (state !== 'live' && state !== 'muted') return false
    if (source !== 'click' && elapsed < 600 && state === 'muted') return false
    return await chrome.tabs.sendMessage(tabId, {
      type: 'toggle', session, state, expires: now + 1500,
    }, { frameId: 0 })
  } catch {
    // Don't retry against a different tab after a navigation or disconnect.
    return false
  } finally {
    busy = false
  }
}

chrome.commands.onCommand.addListener(command => {
  if (command === commandName) void toggle(null, 'command')
})

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return
  const popup = sender.url === chrome.runtime.getURL('popup.html')
  if (!popup && (!sender.tab || sender.frameId !== 0)) return

  if (message.type === 'binding') {
    getBinding().then(respond, () => respond(null))
    return true
  }
  if (!message.room?.session) return
  if (message.type === 'click' && popup) {
    toggle(message.room, 'click').then(respond)
    return true
  }
  if (message.type === 'fallback') {
    const expected = popup ? message.room : { ...message.room, tabId: sender.tab.id }
    toggle(expected, 'fallback', message.shortcut).then(respond)
    return true
  }
})
