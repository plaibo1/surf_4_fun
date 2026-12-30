import { ipcRenderer } from 'electron'
import type { UpdateState } from './windowsUpdates'

window.addEventListener('DOMContentLoaded', () => {
  for (const button of document.querySelectorAll('button')) {
    button.addEventListener('click', () => ipcRenderer.send('frame:action', button.id))
  }
  const maximize = document.getElementById('maximize')!
  const restart = document.querySelector<HTMLButtonElement>('#restart')!
  const update = document.getElementById('update')!
  const intro = document.querySelector('main')!
  const message = document.getElementById('message')!
  ipcRenderer.on('frame:started', () => {
    intro.hidden = true
    update.hidden = !update.textContent
  })
  ipcRenderer.on('frame:update', (_, state: UpdateState, connected: boolean) => {
    const progress = state.phase === 'downloading' ? `Загрузка обновления · ${state.percent}%` : ''
    const checking = state.phase === 'checking' ? 'Проверяем обновления…' : ''
    message.textContent = progress || checking || 'Джамалик выходит на связь…'
    update.textContent = progress || checking
    update.hidden = !intro.hidden || !update.textContent
    restart.hidden = state.phase !== 'ready'
    if (state.phase === 'ready') {
      restart.disabled = connected
      restart.textContent = connected ? 'Обновление готово' : 'Перезапустить и обновить'
      restart.title = connected ? 'Выйдите из комнаты для перезапуска' : `Установить версию ${state.version}`
    }
  })
  ipcRenderer.on('frame:maximized', (_, maximized: boolean) => {
    maximize.classList.toggle('restore', maximized)
    maximize.title = maximized ? 'Восстановить' : 'Развернуть'
    maximize.setAttribute('aria-label', maximize.title)
  })
})
