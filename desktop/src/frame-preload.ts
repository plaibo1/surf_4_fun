import { ipcRenderer } from 'electron'

window.addEventListener('DOMContentLoaded', () => {
  for (const button of document.querySelectorAll('button')) {
    button.addEventListener('click', () => ipcRenderer.send('frame:action', button.id))
  }
  const maximize = document.getElementById('maximize')!
  ipcRenderer.on('frame:maximized', (_, maximized: boolean) => {
    maximize.classList.toggle('restore', maximized)
    maximize.title = maximized ? 'Восстановить' : 'Развернуть'
    maximize.setAttribute('aria-label', maximize.title)
  })
})
