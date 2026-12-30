import { ipcRenderer } from 'electron'
import type { DesktopSettings, MicState } from '../../src/desktop-contract'

const labels: Record<MicState, string> = {
  live: 'Включён',
  muted: 'Выключен',
  checking: 'Проверка',
  deafened: 'Тотальный мут',
  waiting: 'Нет микрофона',
}

interface Indicator {
  revision: number
  state: MicState
  style: DesktopSettings['overlayStyle']
  size: number
  opacity: number
  moving: boolean
}

ipcRenderer.on('overlay:state', (_, data: Indicator) => {
  const panel = document.querySelector('main')!
  const changed = panel.dataset.state !== data.state
  panel.dataset.state = data.state
  panel.dataset.style = data.style
  panel.style.setProperty('--icon', 'url("../assets/' + data.state + '.png")')
  panel.style.setProperty('--mic-size', data.size + 'px')
  panel.style.opacity = String(data.opacity)
  panel.classList.toggle('moving', data.moving)
  panel.querySelector('.caption')!.textContent = data.style === 'label' ? labels[data.state] : ''
  ipcRenderer.send('overlay:layout', data.revision, panel.offsetWidth, panel.offsetHeight)
  if (changed && !data.moving && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    panel.animate([{ scale: '.90' }, { scale: '1' }], { duration: 150, easing: 'ease-out' })
  }
})
