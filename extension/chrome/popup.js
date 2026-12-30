import { findRoom, sameRoom, site } from './rooms.js'
import { commandName, getBinding } from './shortcut.js'

const states = {
  idle: ['Вы вне комнаты', 'Откройте Surf 4 Fun и войдите в голосовую комнату.'],
  waiting: ['Ждём микрофон', 'Проверьте подключение и доступ сайта к микрофону.'],
  unknown: ['Статус неизвестен', 'Обновите вкладку комнаты, чтобы продолжить.'],
  reload: ['Обновите вкладку', 'Перезагрузите страницу комнаты после установки расширения.'],
  multiple: ['Несколько комнат', 'Оставьте одну комнату, чтобы управлять микрофоном.'],
  checking: ['Проверка микрофона', 'Для переключения остановите проверку в комнате.'],
  deafened: ['Тотальный мут', 'Снимите его в комнате. Включатся и звук, и микрофон.'],
  live: ['Вас слышно', 'Нажмите на микрофон или клавиши, чтобы выключить микрофон.'],
  muted: ['Микрофон выключен', 'Нажмите на микрофон или клавиши, чтобы вас слышали.'],
  error: ['Комната недоступна', 'Проверьте доступ расширения к сайту и обновите вкладку.'],
}

const element = id => document.getElementById(id)
const mic = element('mic')
const keys = element('keys')
const hint = element('hint')
const received = element('received')
const settings = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
element('open').href = site
element('privacy').href = site + 'extension-privacy.html'
element('settings').onclick = settings
element('help').onclick = () => chrome.runtime.openOptionsPage()

for (const wave of document.querySelectorAll('.wave')) {
  for (const height of [4, 8, 14, 8, 20, 32, 13, 6, 18, 38, 52, 23, 12, 26]) {
    const bar = document.createElement('i')
    bar.style.height = height + 'px'
    wave.append(bar)
  }
}

let room = { state: 'idle' }
let binding
let pending = false
let revision = 0
let flashTimer

function renderShortcut(next) {
  if (binding && binding.shortcut === next.shortcut && binding.action === next.action) return
  binding = next
  received.textContent = 'Ждём команду от Chrome'
  received.classList.remove('success')
  keys.replaceChildren()
  keys.classList.toggle('unbound', !binding.shortcut)
  if (binding.shortcut) {
    for (const { label } of binding.keys) {
      if (keys.childElementCount) {
        const plus = document.createElement('span')
        plus.textContent = '+'
        keys.append(plus)
      }
      const key = document.createElement('kbd')
      key.textContent = label
      key.classList.toggle('long', label.length > 3)
      keys.append(key)
    }
    keys.setAttribute('aria-label', 'Переключить микрофон, ' + binding.shortcut)
  } else {
    keys.textContent = 'Назначить сочетание'
    keys.setAttribute('aria-label', keys.textContent)
  }
  hint.classList.toggle('warn', Boolean(binding.action || !binding.shortcut))
  if (binding.action) {
    hint.textContent = binding.action + ' открывает это окно. Для мута выберите строку «Микрофон Surf 4 Fun».'
  } else if (!binding.shortcut) {
    hint.textContent = 'Chrome не назначил клавиши. Выберите свободное сочетание для микрофона.'
  } else {
    hint.textContent = 'Для игры выберите «Глобально» в строке микрофона.'
  }
}

async function refresh() {
  const request = ++revision
  const [nextRoom, nextBinding] = await Promise.all([
    findRoom().catch(() => ({ state: 'error' })),
    getBinding().catch(() => null),
  ])
  if (request !== revision) return
  renderShortcut(nextBinding ?? { shortcut: '', action: '' })
  room = nextRoom
  if (room.state === document.body.dataset.state && !element('detail').hasAttribute('data-error')) return
  element('detail').removeAttribute('data-error')
  document.body.dataset.state = room.state
  const [title, detail] = states[room.state] ?? states.error
  element('status').textContent = title
  element('detail').textContent = detail
  mic.disabled = !room.session || !['live', 'muted'].includes(room.state)
  mic.setAttribute('aria-label', mic.disabled ? title :
    room.state === 'live' ? 'Выключить микрофон' : 'Включить микрофон')
}

function flash() {
  clearTimeout(flashTimer)
  document.body.classList.add('fired')
  flashTimer = setTimeout(() => document.body.classList.remove('fired'), 190)
}

async function switchMic(type, expected) {
  flash()
  if (pending || mic.disabled || !sameRoom(expected, room)) return
  pending = true
  try {
    const ok = await chrome.runtime.sendMessage({ type, room: expected, shortcut: binding?.shortcut })
    await refresh()
    if (!ok && sameRoom(expected, room)) {
      element('detail').setAttribute('data-error', '')
      element('detail').textContent = 'Не удалось переключить. Попробуйте ещё раз.'
    }
  } catch {
    element('detail').textContent = 'Откройте расширение заново и обновите вкладку комнаты.'
  } finally {
    pending = false
  }
}

// A long press must not toggle a different call if the popup refreshed in between.
for (const button of [mic, keys]) {
  let pressedRoom
  button.onpointerdown = () => { pressedRoom = room }
  button.onpointercancel = button.onblur = () => { pressedRoom = null }
  button.onkeydown = event => {
    if (event.code !== 'Space' && event.code !== 'Enter') return
    if (event.repeat) event.preventDefault()
    else pressedRoom = room
  }
  button.onclick = () => {
    if (button === keys && !binding?.shortcut) settings()
    else switchMic('click', pressedRoom ?? room)
    pressedRoom = null
  }
}

function highlight(event) {
  keys.querySelectorAll('kbd').forEach((key, index) => {
    const modifier = binding.keys[index].modifier
    const down = modifier ? event[modifier] : event.type === 'keydown' && event.code === binding.match?.code
    key.classList.toggle('pressed', down)
  })
}

window.addEventListener('keydown', event => {
  highlight(event)
  if (!event.isTrusted || event.repeat || !binding?.match ||
      !Object.entries(binding.match).every(([key, value]) => event[key] === value)) return
  event.preventDefault()
  switchMic('fallback', room)
})
window.addEventListener('keyup', highlight)
window.addEventListener('blur', () => {
  for (const key of keys.querySelectorAll('kbd')) key.classList.remove('pressed')
})

// Only the browser command counts as a successful test, never a click or DOM fallback.
chrome.commands.onCommand.addListener(async command => {
  if (command !== commandName) return
  flash()
  const time = new Date().toLocaleTimeString('ru')
  // The settings tab may have been in the background while the shortcut changed.
  const current = await getBinding().catch(() => null)
  if (current) renderShortcut(current)
  received.textContent = 'Chrome передал команду · ' + time
  received.classList.add('success')
  setTimeout(refresh, 150)
})

if (await chrome.tabs.getCurrent()) document.body.classList.add('full')
refresh()
window.addEventListener('focus', refresh)
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() })
setInterval(() => { if (!document.hidden) refresh() }, 1000)
