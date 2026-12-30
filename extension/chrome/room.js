// The same tab can leave one room and join another without reloading the document.
const sessions = new WeakMap()

// Rooms opened on the previous site build have no data-s4f-mic attribute.
// Only click when both controls and the local status agree. In particular,
// "Мут" alone doesn't distinguish a muted mic from a deafened user.
function legacyState(button) {
  const headphones = button.previousElementSibling
  if (!headphones?.matches('button[aria-label="Тотальный мут"]')) return 'unknown'
  const label = button.parentElement.previousElementSibling?.querySelector(':scope > p')?.textContent.trim()
  if (label === 'Нет звука') return 'waiting'
  if (button.disabled || label === 'Проверка') return 'checking'
  if (headphones.querySelector(':scope > div > svg.lucide-headphones')) return 'deafened'
  if (!headphones.querySelector(':scope > svg.lucide-headphones')) return 'unknown'
  if (label === 'Мут' && button.querySelector('svg.lucide-mic-off')) return 'muted'
  if (label === 'Вас слышно' && button.querySelector('svg.lucide-mic')) return 'live'
  return 'unknown'
}

function microphone() {
  const button = document.querySelector('button[data-s4f-mic]') ??
    document.querySelector('button[aria-label="Включить/выключить микрофон"]')
  if (!button) return null
  if (!sessions.has(button)) sessions.set(button, crypto.randomUUID())
  const session = sessions.get(button)
  const state = button.dataset.s4fMic ?? legacyState(button)
  return { button, session, state }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return
  const mic = microphone()
  if (!mic || message.type === 'status') {
    respond(mic && { state: mic.state, session: mic.session })
    return
  }

  const { button, session, state } = mic
  // Never apply a command to a new call or undo a change made during lookup.
  if (message.type === 'toggle' && message.session === session && message.state === state &&
      (state === 'live' || state === 'muted') && !button.disabled && Date.now() <= message.expires) {
    if (button.dataset.s4fMic === undefined) button.click()
    else button.dispatchEvent(new Event('s4f-toggle-mic'))
    respond(true)
    return
  }
  respond(false)
})

// Chrome can deliver a remapped shortcut as a normal key event instead of a
// command. Only match the configured combination, and only on this room page.
let binding
async function syncBinding() {
  binding = null
  if (chrome.runtime.id) {
    binding = await chrome.runtime.sendMessage({ type: 'binding' }).catch(() => null)
  }
}
syncBinding()
window.addEventListener('focus', syncBinding)
window.addEventListener('keydown', event => {
  if (!event.isTrusted || event.isComposing || !chrome.runtime.id || !binding?.match) return
  if (event.code !== binding.match.code ||
      !Object.entries(binding.match).every(([key, value]) => event[key] === value)) return

  const mic = microphone()
  if (!mic) return
  // The old room also handles modified M as a local shortcut.
  event.preventDefault()
  event.stopImmediatePropagation()
  if (event.repeat || (mic.state !== 'live' && mic.state !== 'muted')) return
  chrome.runtime.sendMessage({
    type: 'fallback', shortcut: binding.shortcut, room: { state: mic.state, session: mic.session },
  }).catch(() => {})
}, true)
